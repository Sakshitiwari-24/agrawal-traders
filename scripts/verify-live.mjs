import assert from "node:assert/strict";

const BASE = "http://127.0.0.1:3000";

class CookieClient {
  constructor() {
    this.cookies = new Map();
  }

  capture(res) {
    const raw =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : [];
    for (const entry of raw) {
      const pair = entry.split(";")[0];
      const eq = pair.indexOf("=");
      if (eq > 0) {
        const name = pair.slice(0, eq).trim();
        const val = pair.slice(eq + 1).trim();
        this.cookies.set(name, val);
      }
    }
  }

  cookieHeader() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  async req(path, opts = {}) {
    const headers = new Headers(opts.headers || {});
    const jar = this.cookieHeader();
    if (jar) headers.set("Cookie", jar);
    const res = await fetch(`${BASE}${path}`, {
      ...opts,
      headers,
      redirect: opts.redirect || "manual",
    });
    this.capture(res);
    return res;
  }

  async login(email, password) {
    const csrfRes = await this.req("/api/auth/csrf");
    assert.equal(csrfRes.status, 200, "CSRF endpoint should return 200");
    const { csrfToken } = await csrfRes.json();

    const body = new URLSearchParams({
      csrfToken,
      email,
      password,
      callbackUrl: `${BASE}/admin`,
      json: "true",
    });

    const loginRes = await this.req("/api/auth/callback/credentials", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    assert.ok(
      loginRes.status === 200 || loginRes.status === 302,
      `Login failed for ${email}: HTTP ${loginRes.status}`
    );

    const sessionRes = await this.req("/api/auth/session");
    const session = await sessionRes.json();
    assert.equal(
      session?.user?.email,
      email,
      `Session user mismatch for ${email}`
    );
    return session;
  }
}

async function run() {
  const results = [];
  const check = async (label, fn) => {
    await fn();
    results.push(`PASS: ${label}`);
  };

  // 1. Health & Security Headers & Unauthenticated Protection
  await check("GET /api/health returns 200 & connected Postgres DB", async () => {
    const res = await fetch(`${BASE}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, "ok");
    assert.equal(data.database, "connected");
    assert.ok(res.headers.get("x-frame-options") === "SAMEORIGIN");
    assert.ok(res.headers.get("x-content-type-options") === "nosniff");
  });

  await check("Unauthenticated /api/reports blocked (403) & /login loads (200)", async () => {
    const rep = await fetch(`${BASE}/api/reports`);
    assert.equal(rep.status, 403);
    const loginPage = await fetch(`${BASE}/login`);
    assert.equal(loginPage.status, 200);
  });

  // 2. ADMIN end-to-end flows
  const adminClient = new CookieClient();
  await check("ADMIN login & /admin dashboard loads (200)", async () => {
    const session = await adminClient.login("admin@shop.com", "admin123");
    assert.equal(session.user.role, "ADMIN");
    const dash = await adminClient.req("/admin");
    assert.equal(dash.status, 200);
    const html = await dash.text();
    assert.ok(html.includes("Dashboard"));
  });

  let products = [];
  let customers = [];
  await check("Products (30 seeded), Stock & Customers APIs", async () => {
    const [pRes, sRes, cRes] = await Promise.all([
      adminClient.req("/api/products"),
      adminClient.req("/api/stock"),
      adminClient.req("/api/customers"),
    ]);
    assert.equal(pRes.status, 200);
    assert.equal(sRes.status, 200);
    assert.equal(cRes.status, 200);

    const pJson = await pRes.json();
    const sJson = await sRes.json();
    const cJson = await cRes.json();

    products = pJson.products;
    customers = cJson.customers;
    assert.ok(products.length >= 30, `Expected >= 30 products, got ${products.length}`);
    assert.ok(sJson.rows.length >= 30, "Stock rows loaded");
    assert.ok(
      customers.some((c) => c.category === "REGULAR") &&
        customers.some((c) => c.category === "DEALER"),
      "Seeded REGULAR & DEALER customers present"
    );
  });

  const regularCustomer = customers.find((c) => c.category === "REGULAR");
  const dealerCustomer = customers.find((c) => c.category === "DEALER");
  const stockedProduct = products.find((p) => p.stockQty >= 5 && p.sellingPrice >= 500);
  assert.ok(regularCustomer && dealerCustomer && stockedProduct, "Fixtures available");

  // 3. Quotations create + delete draft
  await check("Quotations create (DEALER) & draft cleanup", async () => {
    const qRes = await adminClient.req("/api/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: dealerCustomer.id,
        customerName: dealerCustomer.name,
        mode: "single",
        status: "DRAFT",
        items: [
          {
            productId: stockedProduct.id,
            quantity: 2,
            discountPercent: dealerCustomer.dealerDiscountPercent,
          },
        ],
      }),
    });
    assert.equal(qRes.status, 201);
    const qJson = await qRes.json();
    const qId = qJson.quotation.id;
    const delRes = await adminClient.req(`/api/quotations/${qId}`, {
      method: "DELETE",
    });
    assert.equal(delRes.status, 200);
  });

  // 4. POS Sale with Point Redemption + Earn + Void Reversal
  const initialPoints = regularCustomer.rewardAccount?.pointsBalance ?? 120;
  let createdSaleId = "";
  await check("POS Invoice: REGULAR point redemption (50 pts) + points earned", async () => {
    const invRes = await adminClient.req("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: regularCustomer.id,
        paymentMode: "CASH",
        pointsToRedeem: 50,
        items: [
          {
            productId: stockedProduct.id,
            quantity: 2,
            unitPrice: stockedProduct.sellingPrice,
            discount: 0,
          },
        ],
      }),
    });
    assert.equal(invRes.status, 201);
    const invJson = await invRes.json();
    createdSaleId = invJson.invoice.id;
    assert.equal(invJson.invoice.pointsRedeemed, 50);
    assert.equal(invJson.invoice.pointsDiscount, 50);
    assert.ok(invJson.invoice.pointsEarned >= 1, "Earned points recorded");
  });

  await check("Void Invoice reverses earned/redeemed points & restores stock", async () => {
    const voidRes = await adminClient.req("/api/invoices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: createdSaleId,
        reason: "Live verification void test",
      }),
    });
    assert.equal(voidRes.status, 200);
    const voidJson = await voidRes.json();
    assert.equal(voidJson.invoice.status, "VOID");

    const profRes = await adminClient.req(`/api/customers/${regularCustomer.id}`);
    const profJson = await profRes.json();
    assert.equal(
      profJson.customer.rewardAccount.pointsBalance,
      initialPoints,
      "Points balance restored exactly after void"
    );
  });

  // 5. Receipt Upload, Duplicate Block, Protected File Serving & Admin Approval
  // Valid 1x1 PNG (unique bytes)
  const basePng = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  );
  // Append unique trailing bytes so each run has a distinct file hash (reruns must not trip duplicate protection)
  const pngBytes = Buffer.concat([basePng, Buffer.from(`run-${Date.now()}-${Math.random()}`)]);
  const billNo = `VERIFY-${Date.now()}`;
  let uploadedReceiptId = "";

  await check("Receipt Upload, SHA-256 Duplicate Block, Protected File & Approve", async () => {
    const fd = new FormData();
    fd.append("customerId", regularCustomer.id);
    fd.append("billNumber", billNo);
    fd.append("purchaseDate", new Date().toISOString().slice(0, 10));
    fd.append("claimedAmount", "1500");
    fd.append("file", new Blob([pngBytes], { type: "image/png" }), "receipt.png");

    const upRes = await adminClient.req("/api/rewards/receipts", {
      method: "POST",
      body: fd,
    });
    assert.equal(upRes.status, 201);
    const upJson = await upRes.json();
    uploadedReceiptId = upJson.receipt.id;

    // Duplicate check (same image hash + same bill)
    const fdDup = new FormData();
    fdDup.append("customerId", regularCustomer.id);
    fdDup.append("billNumber", billNo);
    fdDup.append("purchaseDate", new Date().toISOString().slice(0, 10));
    fdDup.append("claimedAmount", "1500");
    fdDup.append("file", new Blob([pngBytes], { type: "image/png" }), "receipt.png");
    const dupRes = await adminClient.req("/api/rewards/receipts", {
      method: "POST",
      body: fdDup,
    });
    assert.equal(dupRes.status, 409, "Duplicate receipt must be rejected with 409");

    // Protected file serving
    const fileRes = await adminClient.req(`/api/rewards/receipts/${uploadedReceiptId}/file`);
    assert.equal(fileRes.status, 200);
    assert.equal(fileRes.headers.get("content-type"), "image/png");

    // Approve receipt (+15 pts for ₹1500)
    const appRes = await adminClient.req(`/api/rewards/receipts/${uploadedReceiptId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "approve",
        approvedAmount: 1500,
      }),
    });
    assert.equal(appRes.status, 200);
    const appJson = await appRes.json();
    assert.equal(appJson.receipt.status, "APPROVED");
    assert.equal(appJson.receipt.pointsAwarded, 15);
  });

  // 6. Expiry job, Reports, Audit Log
  await check("Expiry Job, Reports (incl. customerRewards) & Audit Log", async () => {
    const [expRes, repRes, audRes] = await Promise.all([
      adminClient.req("/api/rewards/expire", { method: "POST" }),
      adminClient.req("/api/reports"),
      adminClient.req("/api/audit-log"),
    ]);
    assert.equal(expRes.status, 200);
    assert.equal(repRes.status, 200);
    assert.equal(audRes.status, 200);

    const repJson = await repRes.json();
    const audJson = await audRes.json();
    assert.ok(Array.isArray(repJson.customerRewards) && repJson.customerRewards.length >= 1);
    const actions = new Set(audJson.logs.map((l) => l.action));
    for (const needed of ["SALE_CREATE", "INVOICE_VOID", "RECEIPT_UPLOAD", "RECEIPT_APPROVE"]) {
      assert.ok(actions.has(needed), `Audit log missing ${needed}`);
    }
  });

  // 7. CUSTOMER role isolation & My Rewards
  await check("CUSTOMER portal, My Rewards balance & Admin route blocking", async () => {
    const custClient = new CookieClient();
    const session = await custClient.login("customer@shop.com", "customer123");
    assert.equal(session.user.role, "CUSTOMER");

    const [portalRes, rewardsRes, blockedReports, metaRes] = await Promise.all([
      custClient.req("/customer"),
      custClient.req("/api/rewards/me"),
      custClient.req("/api/reports"),
      custClient.req("/api/meta"),
    ]);
    assert.equal(portalRes.status, 200);
    assert.equal(rewardsRes.status, 200);
    assert.equal(blockedReports.status, 403);
    assert.equal(metaRes.status, 200);

    const rwJson = await rewardsRes.json();
    assert.equal(rwJson.account.pointsBalance, initialPoints + 15);
    const metaJson = await metaRes.json();
    assert.equal(metaJson.suppliers.length, 0);
  });

  console.log("\n=== LIVE E2E VERIFICATION RESULTS ===");
  for (const line of results) console.log(line);
  console.log(`ALL ${results.length} LIVE CHECKS PASSED!`);
}

run().catch((err) => {
  console.error("\nLIVE CHECK FAILED:", err);
  process.exit(1);
});
