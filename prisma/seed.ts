import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const isProd = process.env.NODE_ENV === "production";
  const adminEmail = process.env.ADMIN_INITIAL_EMAIL || "admin@shop.com";
  const adminName = process.env.ADMIN_INITIAL_NAME || "Ranjan Agrawal (Admin)";
  const adminPass = process.env.ADMIN_INITIAL_PASSWORD || (isProd ? "" : "admin123");

  if (isProd && (!adminPass || adminPass === "admin123" || adminPass.length < 10)) {
    throw new Error(
      "Production seed blocked: set a strong ADMIN_INITIAL_PASSWORD (min 10 chars, not 'admin123') in .env"
    );
  }

  const adminHash = await bcrypt.hash(adminPass, 12);
  const seedDemo = !isProd || process.env.SEED_DEMO_DATA === "true";

  await prisma.shopSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      shopName: "Agrawal Traders",
      address: "Main Hardware Market, Sector 14",
      phone: "+91 98765 43210",
      gstin: "07AABCA1234F1Z5",
      upiId: "agrawaltraders@upi",
      invoicePrefix: "AT",
      nextInvoiceNumber: 5,
    },
  });

  await prisma.rewardSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      isEnabled: true,
      pointsPerRupee: 0.01,
      pointValueInRupees: 1,
      minPointsToRedeem: 50,
      maxRedeemPercentPerBill: 25,
      expiryMonths: 12,
    },
  });

  // Admin account (mustChangePassword = true in production until changed)
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash: adminHash,
      role: "ADMIN",
      phone: "9876543210",
      mustChangePassword: isProd,
    },
  });

  let customerUserId: string | null = null;
  if (seedDemo) {
    const cashierHash = await bcrypt.hash(process.env.CASHIER_INITIAL_PASSWORD || "cashier123", 12);
    const custHash = await bcrypt.hash(process.env.CUSTOMER_SEED_PASSWORD || "customer123", 12);

    await prisma.user.upsert({
      where: { email: "cashier@shop.com" },
      update: {},
      create: {
        name: "Counter Cashier",
        email: "cashier@shop.com",
        passwordHash: cashierHash,
        role: "CASHIER",
        phone: "9876543211",
        mustChangePassword: isProd,
      },
    });

    const custUser = await prisma.user.upsert({
      where: { email: process.env.CUSTOMER_SEED_EMAIL || "customer@shop.com" },
      update: {},
      create: {
        name: "Rajesh Sharma (Customer)",
        email: process.env.CUSTOMER_SEED_EMAIL || "customer@shop.com",
        passwordHash: custHash,
        role: "CUSTOMER",
        phone: "9811223344",
      },
    });
    customerUserId = custUser.id;
  }

  // Customers (REGULAR + DEALER)
  const cust1 = await prisma.customer.upsert({
    where: { phone: "9811223344" },
    update: {
      category: "REGULAR",
      ...(customerUserId ? { userId: customerUserId } : {}),
    },
    create: {
      name: "Rajesh Sharma (Contractor)",
      phone: "9811223344",
      email: "customer@shop.com",
      address: "Sector 14 Site",
      category: "REGULAR",
      udhaarBalance: 2450,
      userId: customerUserId,
    },
  });

  const existingTxCount = await prisma.rewardTransaction.count({
    where: { customerId: cust1.id },
  });
  if (seedDemo && existingTxCount === 0) {
    const expiry = new Date();
    expiry.setMonth(expiry.getMonth() + 12);
    await prisma.rewardTransaction.create({
      data: {
        customerId: cust1.id,
        type: "EARN",
        points: 120,
        reason: "Welcome opening reward balance",
        expiresAt: expiry,
        createdById: admin.id,
        createdByName: admin.name,
      },
    });
    await prisma.rewardAccount.upsert({
      where: { customerId: cust1.id },
      update: { pointsBalance: 120, lifetimePoints: 120 },
      create: {
        customerId: cust1.id,
        pointsBalance: 120,
        lifetimePoints: 120,
      },
    });
  }

  const cust2 = await prisma.customer.upsert({
    where: { phone: "9899887766" },
    update: {},
    create: {
      name: "Amit Verma (Dealer)",
      phone: "9899887766",
      address: "New Colony",
      category: "DEALER",
      dealerDiscountPercent: 5,
      creditLimit: 50000,
      udhaarBalance: 1200,
    },
  });

  // Categories: Pipes, Fittings, Tiles, Sanitaryware, Taps, Tools
  const catList = [
    { name: "Pipes", slug: "pipes", imageUrl: "/images/cat-pipes.jpg" },
    { name: "Fittings", slug: "fittings", imageUrl: "/images/cat-pipes-alt.jpg" },
    { name: "Tiles", slug: "tiles", imageUrl: "/images/cat-tiles.jpg" },
    { name: "Sanitaryware", slug: "sanitaryware", imageUrl: "/images/cat-sanitaryware.jpg" },
    { name: "Taps", slug: "taps", imageUrl: "/images/cat-taps.jpg" },
    { name: "Tools", slug: "tools", imageUrl: "/images/cat-tools.jpg" },
  ];
  const cats: Record<string, string> = {};
  for (const c of catList) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: c,
    });
    cats[c.slug] = row.id;
  }

  // Brands (Plasto & pipe brands, Jaquar, etc.)
  const brandNames = [
    "Plasto",
    "Astral",
    "Finolex",
    "Supreme",
    "Ashirvad",
    "Prince",
    "Jaquar",
    "Hindware",
    "Cera",
    "Kajaria",
    "Somany",
    "Bosch",
  ];
  const brands: Record<string, string> = {};
  for (const name of brandNames) {
    const slug = name.toLowerCase();
    const row = await prisma.brand.upsert({
      where: { slug },
      update: {},
      create: { name, slug },
    });
    brands[slug] = row.id;
  }

  // Suppliers (idempotent check by phone)
  const existingSup1 = await prisma.supplier.findFirst({ where: { phone: "9811001122" } });
  const sup1 =
    existingSup1 ??
    (await prisma.supplier.create({
      data: {
        name: "Plasto & Astral Pipe Distributors",
        phone: "9811001122",
        gstin: "07AABCP1234F1Z5",
        address: "Industrial Area Phase 2",
        payableBalance: 14000,
      },
    }));
  const existingSup2 = await prisma.supplier.findFirst({ where: { phone: "9811003344" } });
  const sup2 =
    existingSup2 ??
    (await prisma.supplier.create({
      data: {
        name: "Jaquar & Kajaria Trade Depot",
        phone: "9811003344",
        gstin: "07AABCJ5678G1Z2",
        address: "Sanitary & Tile Market",
        payableBalance: 0,
      },
    }));

  // 30 Sample Products with Opening Stock via StockMovement
  const sampleProducts = [
    // Pipes (7)
    { name: "Plasto UPVC Pipe 25mm (3m)", sku: "PLS-UP25", cat: "pipes", brand: "plasto", unit: "meter", buy: 58, sell: 78, gst: 18, stock: 120, min: 20, img: "/images/cat-pipes.jpg" },
    { name: "Plasto Agri PVC Pipe 90mm 6kg (6m)", sku: "PLS-AG90", cat: "pipes", brand: "plasto", unit: "pcs", buy: 980, sell: 1220, gst: 18, stock: 35, min: 8, img: "/images/cat-pipes.jpg" },
    { name: "Astral CPVC Pro Pipe 25mm (3m)", sku: "AST-CP25", cat: "pipes", brand: "astral", unit: "pcs", buy: 265, sell: 345, gst: 18, stock: 80, min: 15, img: "/images/cat-pipes-alt.jpg" },
    { name: "Astral CPVC Pro Pipe 20mm (3m)", sku: "AST-CP20", cat: "pipes", brand: "astral", unit: "pcs", buy: 195, sell: 255, gst: 18, stock: 95, min: 15, img: "/images/cat-pipes-alt.jpg" },
    { name: "Finolex SWR Ringfit Pipe 110mm (3m)", sku: "FIN-SWR110", cat: "pipes", brand: "finolex", unit: "pcs", buy: 710, sell: 890, gst: 18, stock: 45, min: 10, img: "/images/cat-pipes.jpg" },
    { name: "Supreme UPVC Schedule 80 Pipe 32mm", sku: "SUP-UP32", cat: "pipes", brand: "supreme", unit: "pcs", buy: 350, sell: 450, gst: 18, stock: 40, min: 10, img: "/images/cat-pipes.jpg" },
    { name: "Ashirvad FlowGuard CPVC Pipe 25mm", sku: "ASH-CP25", cat: "pipes", brand: "ashirvad", unit: "pcs", buy: 280, sell: 360, gst: 18, stock: 60, min: 10, img: "/images/cat-pipes-alt.jpg" },

    // Fittings (5)
    { name: "Plasto UPVC Elbow 90° 25mm", sku: "PLS-EL25", cat: "fittings", brand: "plasto", unit: "pcs", buy: 18, sell: 28, gst: 18, stock: 250, min: 40, img: "/images/cat-pipes-alt.jpg" },
    { name: "Astral CPVC Brass Elbow 25x15mm", sku: "AST-BE25", cat: "fittings", brand: "astral", unit: "pcs", buy: 105, sell: 145, gst: 18, stock: 110, min: 20, img: "/images/cat-pipes-alt.jpg" },
    { name: "Ashirvad CPVC Tee 25mm", sku: "ASH-T25", cat: "fittings", brand: "ashirvad", unit: "pcs", buy: 32, sell: 45, gst: 18, stock: 180, min: 30, img: "/images/cat-pipes-alt.jpg" },
    { name: "Prince UPVC Ball Valve 25mm", sku: "PRN-BV25", cat: "fittings", brand: "prince", unit: "pcs", buy: 155, sell: 210, gst: 18, stock: 55, min: 10, img: "/images/cat-pipes-alt.jpg" },
    { name: "Astral CPVC Solvent Cement 118ml", sku: "AST-SOL118", cat: "fittings", brand: "astral", unit: "pcs", buy: 180, sell: 240, gst: 18, stock: 4, min: 10, img: "/images/cat-pipes.jpg" },

    // Tiles (5)
    { name: "Kajaria 600x600mm Matt Vitrified Tile", sku: "KAJ-600M", cat: "tiles", brand: "kajaria", unit: "box", buy: 790, sell: 990, gst: 18, stock: 85, min: 15, img: "/images/cat-tiles.jpg" },
    { name: "Somany 800x800mm Glossy Marble Tile", sku: "SOM-800G", cat: "tiles", brand: "somany", unit: "box", buy: 1280, sell: 1590, gst: 18, stock: 50, min: 10, img: "/images/prod-marble-tiles.jpg" },
    { name: "Kajaria 300x450mm Glossy Wall Tile", sku: "KAJ-304G", cat: "tiles", brand: "kajaria", unit: "box", buy: 380, sell: 495, gst: 18, stock: 70, min: 12, img: "/images/cat-tiles.jpg" },
    { name: "Cera Anti-Skid Bathroom Tile 300x300", sku: "CER-AS300", cat: "tiles", brand: "cera", unit: "box", buy: 370, sell: 480, gst: 18, stock: 42, min: 10, img: "/images/cat-tiles.jpg" },
    { name: "Kajaria Tile Adhesive 20kg Bag", sku: "KAJ-ADH20", cat: "tiles", brand: "kajaria", unit: "box", buy: 340, sell: 460, gst: 18, stock: 65, min: 15, img: "/images/cat-tiles.jpg" },

    // Sanitaryware (5)
    { name: "Hindware Flora Wall Hung Wash Basin", sku: "HND-WB01", cat: "sanitaryware", brand: "hindware", unit: "pcs", buy: 1850, sell: 2450, gst: 18, stock: 18, min: 4, img: "/images/cat-sanitaryware.jpg" },
    { name: "Hindware Sleek One-Piece Rimless EWC", sku: "HND-WC01", cat: "sanitaryware", brand: "hindware", unit: "pcs", buy: 7600, sell: 9800, gst: 18, stock: 12, min: 3, img: "/images/cat-sanitaryware-v2.jpg" },
    { name: "Cera Campbell Wall Hung Commode", sku: "CER-WC02", cat: "sanitaryware", brand: "cera", unit: "pcs", buy: 6100, sell: 7900, gst: 18, stock: 10, min: 3, img: "/images/cat-sanitaryware-alt.jpg" },
    { name: "Jaquar Kubix Half Pedestal Basin", sku: "JAQ-PB03", cat: "sanitaryware", brand: "jaquar", unit: "pcs", buy: 4300, sell: 5600, gst: 18, stock: 9, min: 2, img: "/images/cat-sanitaryware.jpg" },
    { name: "Plasto Triple-Layer Tank 1000L", sku: "PLS-TK1000", cat: "sanitaryware", brand: "plasto", unit: "pcs", buy: 5200, sell: 6500, gst: 18, stock: 14, min: 3, img: "/images/cat-tanks.jpg" },

    // Taps (4)
    { name: "Jaquar Florentine Basin Mixer", sku: "JAQ-FLR01", cat: "taps", brand: "jaquar", unit: "pcs", buy: 2650, sell: 3450, gst: 18, stock: 22, min: 5, img: "/images/cat-taps.jpg" },
    { name: "Jaquar Continental Bib Cock Tap", sku: "JAQ-BIB02", cat: "taps", brand: "jaquar", unit: "pcs", buy: 760, sell: 990, gst: 18, stock: 45, min: 10, img: "/images/cat-taps.jpg" },
    { name: "Jaquar Overhead Rain Shower 200mm", sku: "JAQ-SHW01", cat: "taps", brand: "jaquar", unit: "pcs", buy: 2050, sell: 2650, gst: 18, stock: 16, min: 4, img: "/images/cat-taps.jpg" },
    { name: "Cera Black Matt Pillar Cock Tap", sku: "CER-BLK01", cat: "taps", brand: "cera", unit: "pcs", buy: 1490, sell: 1980, gst: 18, stock: 14, min: 4, img: "/images/cat-taps.jpg" },

    // Tools (4)
    { name: "Bosch GSB 500W Impact Drill Kit", sku: "BSH-500K", cat: "tools", brand: "bosch", unit: "pcs", buy: 2700, sell: 3450, gst: 18, stock: 11, min: 3, img: "/images/cat-tools.jpg" },
    { name: "Bosch GWS 600 Angle Grinder 4\"", sku: "BSH-GWS6", cat: "tools", brand: "bosch", unit: "pcs", buy: 2050, sell: 2590, gst: 18, stock: 3, min: 5, img: "/images/cat-tools.jpg" },
    { name: "Bosch Concrete Drill Bit Set 7-Pc", sku: "BSH-BIT7", cat: "tools", brand: "bosch", unit: "pcs", buy: 420, sell: 580, gst: 18, stock: 28, min: 6, img: "/images/cat-tools.jpg" },
    { name: "Supreme PTFE Thread Seal Tape (Pack 10)", sku: "SUP-PTFE10", cat: "tools", brand: "supreme", unit: "box", buy: 140, sell: 210, gst: 18, stock: 0, min: 10, img: "/images/cat-tools.jpg" },
  ];

  const createdProds: Record<string, { id: string; name: string; sell: number; buy: number }> = {};

  for (const it of sampleProducts) {
    const slug = it.sku.toLowerCase();
    const existing = await prisma.product.findUnique({ where: { sku: it.sku } });
    const prod =
      existing ??
      (await prisma.product.create({
        data: {
          name: it.name,
          slug,
          sku: it.sku,
          barcode: `890${it.sku.replace(/[^A-Z0-9]/g, "")}`,
          hsnCode: "3917",
          unit: it.unit,
          purchasePrice: it.buy,
          sellingPrice: it.sell,
          gstPercent: it.gst,
          minStockLevel: it.min,
          imageUrl: it.img,
          description: `${it.name} — genuine ${it.brand} stock.`,
          isActive: true,
          categoryId: cats[it.cat],
          brandId: brands[it.brand],
          supplierId: it.cat === "pipes" || it.cat === "fittings" ? sup1.id : sup2.id,
        },
      }));

    if (!existing && it.stock > 0) {
      await prisma.stockMovement.create({
        data: {
          productId: prod.id,
          type: "IN",
          quantity: it.stock,
          reason: "Opening stock",
          reference: "SEED-INIT",
          userId: admin.id,
        },
      });
    }
    createdProds[it.sku] = {
      id: prod.id,
      name: prod.name,
      sell: Number(prod.sellingPrice),
      buy: Number(prod.purchasePrice),
    };
  }

  // Sample Sales for Dashboard Charts (dev / demo only)
  const saleCount = await prisma.sale.count();
  if (seedDemo && saleCount === 0) {
    const samples = [
      { no: "AT-0001", daysAgo: 3, cust: cust1, mode: "UPI", sku: "AST-CP25", qty: 10 },
      { no: "AT-0002", daysAgo: 2, cust: cust2, mode: "CASH", sku: "KAJ-600M", qty: 5 },
      { no: "AT-0003", daysAgo: 1, cust: cust1, mode: "CREDIT", sku: "HND-WC01", qty: 1 },
      { no: "AT-0004", daysAgo: 0, cust: null, mode: "CASH", sku: "JAQ-FLR01", qty: 2 },
    ];
    for (const s of samples) {
      const p = createdProds[s.sku];
      const sub = p.sell * s.qty;
      const gst = Math.round(sub * 0.18 * 100) / 100;
      const grand = Math.round((sub + gst) * 100) / 100;
      const dt = new Date();
      dt.setDate(dt.getDate() - s.daysAgo);

      const sale = await prisma.sale.create({
        data: {
          invoiceNumber: s.no,
          customerId: s.cust?.id ?? null,
          customerName: s.cust?.name ?? "Walk-in Customer",
          customerPhone: s.cust?.phone ?? null,
          subtotal: sub,
          gstAmount: gst,
          grandTotal: grand,
          paidAmount: s.mode === "CREDIT" ? 0 : grand,
          paymentMode: s.mode,
          status: s.mode === "CREDIT" ? "UNPAID" : "PAID",
          userId: admin.id,
          createdAt: dt,
          items: {
            create: [
              {
                productId: p.id,
                productName: p.name,
                quantity: s.qty,
                unitPrice: p.sell,
                purchasePrice: p.buy,
                gstPercent: 18,
                gstAmount: gst,
                lineTotal: grand,
              },
            ],
          },
        },
      });
      await prisma.stockMovement.create({
        data: {
          productId: p.id,
          type: "OUT",
          quantity: -s.qty,
          reason: "POS Sale",
          reference: sale.invoiceNumber,
          userId: admin.id,
        },
      });
    }
  }

  console.log(`Seeded 30 products and admin (${adminEmail})${seedDemo ? " + demo cashier/customer/sales" : ""}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
