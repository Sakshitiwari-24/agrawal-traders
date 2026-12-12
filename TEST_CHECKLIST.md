# Test Checklist — Agrawal Traders (Phase 2 Verified)

## Navigation & Removed Modules (Tasks C & D)
- [ ] **Sidebar Inventory:** Left sidebar shows a single **Inventory** entry (`/admin/inventory`); separate Products, Brands, and Categories sidebar links are gone.
- [ ] **Legacy Redirects:** Visiting `/admin/products`, `/admin/brands`, `/admin/categories` redirects to `/admin/inventory?tab=...`.
- [ ] **Inventory Tabs:** Switching between `Products`, `Brands`, and `Categories` updates `?tab=` in the URL; safe-delete blocks deleting a brand/category with products.
- [ ] **Removed Modules:** Purchases, Expenses, Audit Log, Suppliers, and Reports are absent from the sidebar, dashboard widgets, and routes (`/admin/purchases`, `/admin/expenses`, `/admin/audit-log`, `/admin/suppliers`, `/admin/reports` return 404). Dashboard renders with zero errors.
- [ ] **Relocated Exports:** Sales/GST CSV (with Taxable/CGST/SGST) is on `/admin/billing/history`, Stock CSV is on `/admin/stock`, and Rewards CSV/XLSX/ZIP are on `/admin/rewards`.
- [ ] **Product Import & Export:** On `/admin/inventory`, Export CSV/XLSX respects filters; Import validates `.csv`/`.xlsx`, shows row errors before committing, updates by SKU, creates stock movements, and neutralizes formula injection.
- [ ] **Stock Adjustments:** `/admin/stock` allows Stock In and manual Stock Adjustment with a mandatory reason.

## Sales History, Quotation Sync & Role Security (Task E)
- [ ] **Add Sale:** On `/admin/billing/history`, click **+ Add Sale**, add items, save -> creates invoice, appears in Sales History with `BILLING` badge, and deducts stock once.
- [ ] **Quotation to Sale:** Convert an open quotation via **Convert Full Quotation to Sale** -> creates exactly one sale with `QUOTATION` badge and source link; quotation status becomes `CONVERTED`; a second conversion attempt is rejected.
- [ ] **Cashier Role Gate:** Log in as Cashier (`cashier@shop.com`) -> Edit and Delete buttons are hidden on `/admin/billing/history`; direct `PATCH /api/invoices/[id]` or `DELETE /api/invoices/[id]` returns `403 Forbidden`.
- [ ] **Admin Edit Sale:** Log in as Admin (`admin@shop.com`), edit an invoice's item quantities/discounts -> GST totals, stock delta, and reward points reconcile accurately.
- [ ] **Admin Soft Delete & Restore:** Soft-delete an invoice with a mandatory reason -> disappears from default Sales History and `/admin/reports`, stock & points are restored. Toggle **Show Deleted** -> **Restore** brings it back and re-deducts stock/points.

## Rewards Redeem & Search (Tasks A & B)
- [ ] **Redeem Sidebar & Dashboard Widget:** **Redeem** appears right after **Rewards** in the admin sidebar; dashboard shows **Pending Redeem Requests** card linking to `/admin/rewards/redeem`.
- [ ] **Customer Redeem Request:** Log in as a `REGULAR` customer -> `/customer/rewards` shows Available vs Reserved points. Submit **Redeem Points** -> creates `PENDING` request, reserves points (prevents double-requesting the same points). Non-REGULAR customers get `403`.
- [ ] **Admin Redeem Workflow:** On `/admin/rewards/redeem`, **Approve** keeps points reserved; **Reject** (with required reason) releases reserved points; **Fulfil** marks `FULFILLED` and writes a negative `REDEEM` entry in the ledger.
- [ ] **Customer Receipt Upload & Management:** `REGULAR` customer uploads JPG/PNG/WEBP/PDF on `/customer/rewards/upload` -> appears in "My Receipts" and admin queue as `PENDING` (admin sidebar shows pending badge). Customer can edit/re-upload/delete `PENDING` or `REJECTED` receipts (old file removed from disk), while `APPROVED` receipts are locked at both UI and API level.
- [ ] **Rewards Exports:** On `/admin/rewards`, Receipts CSV/XLSX, Download ZIP (up to 200 files), Customer Balances CSV/XLSX, and Ledger CSV respect active filters and require `ADMIN`.

## Build & Database
- [ ] `npx tsc --noEmit` passes with 0 errors.
- [ ] `npx tsx scripts/test-rewards.ts`, `scripts/test-quotation-calc.ts`, and `scripts/test-phase2.ts` all pass.
- [ ] `npm run build` succeeds cleanly.
- [ ] `npx prisma migrate deploy` applies `0001_init`, `0002_customers_rewards`, and `0003_phase2_redeem_and_sales` without data loss.
