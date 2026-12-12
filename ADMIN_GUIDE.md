# Agrawal Traders — Shop Owner Admin Guide

Welcome! This guide explains how to operate the **Agrawal Traders** POS, Inventory, Quotations, Sales History, and Customer Rewards Admin Panel.

## 1. Opening the Admin Panel
- Go to `/login` (or `/admin` directly) and sign in with your **Admin** or **Cashier** credentials.
- **Role access:**
  - **Admin** has full access, including editing/deleting sales, managing reward redemptions, and shop settings.
  - **Cashier** can create bills (POS), manage stock, and view sales history, but cannot edit/delete existing sales or access admin-only reward settings.

## 2. Inventory (Products, Brands & Categories)
- Open **Inventory** from the left sidebar (`/admin/inventory`).
- Switch between the **Products**, **Brands**, and **Categories** tabs (deep-linked via `?tab=products|brands|categories`).
- **Products:** Search, filter by category/brand, add/edit products with image upload, toggle active/inactive, and view live stock status badges (green = in stock, orange = low, red = out of stock).
- **Import & Export:** Click **Export CSV** or **Export XLSX** (respects active search/filters). Click **Import** to download the sample CSV template, upload `.csv`/`.xlsx`, review row-by-row validation errors, and confirm to upsert products by SKU and create opening-stock movements.
- **Brands & Categories:** Add or edit brands/categories. Deleting a brand or category that still has products is safely blocked.

## 3. Stock Management
- Open **Stock** (`/admin/stock`) to view Opening, Total IN, Total OUT, and Remaining stock.
- Use **Stock In** or **Adjust Stock** (with a mandatory reason such as Damage, Loss, or Audit Correction) to update inventory. Every change is recorded in the Stock Movement ledger.

## 4. Quotations & Convert to Sale
- Open **Quotations** (`/admin/quotations`) to create single or brand-split quotations, track revisions, print/save PDF, or share on WhatsApp.
- On a quotation detail page or list, click **Convert to Bill**:
  - **Convert Full Quotation to Sale (1-Click):** Immediately creates an invoice in Sales History, deducts stock once inside a transaction, and marks the quotation `CONVERTED`. Duplicate conversion is blocked automatically.
  - **Partial / Custom in POS:** Opens Billing (POS) prefilled with locked quotation rates.

## 5. Sales History (Add Sale, Edit, Soft Delete & Restore)
- Open **Sales History** (`/admin/billing/history`).
- **Add Sale:** Click **+ Add Sale** at the top right to create a new invoice directly from Sales History (uses the exact same stock and GST engine as POS).
- **Search & Filters:** Filter by invoice number, customer name/phone, date range, payment status, or source (`POS`, `BILLING`, `QUOTATION`). Export the filtered view to CSV.
- **Admin-Only Edit:** Click **Edit** on any non-deleted sale to update customer, items, quantities, rates, discounts, payment mode/status, date, or notes. Totals, GST, stock deltas, Udhaar balance, and reward points reconcile automatically.
- **Admin-Only Soft Delete & Restore:** Click **Delete** and enter a mandatory reason. Stock and earned reward points are restored automatically. Toggle **Show Deleted** to inspect deleted bills and click **Restore** if needed.

## 6. Rewards & Redeem Requests
- **Rewards (`/admin/rewards`):**
  - Search any REGULAR customer by **name, phone number, or ID** (debounced live search; click a customer's name to open their full Reward Summary with balance, available, earned, redeemed, expired, and recent ledger).
  - Approve or reject uploaded customer purchase receipts (shows an **Edited / Re-uploaded** badge if the customer modified a pending/rejected receipt), manually adjust points with a reason, run point expiry, and configure loyalty rules.
  - **Exports:** Download filtered **Receipts CSV / XLSX**, bulk **Download ZIP** of receipt images, single receipt files, **Customer Balances CSV/XLSX**, and **Ledger CSV**.
- **Redeem (`/admin/rewards/redeem`):**
  - Placed right after Rewards in the sidebar.
  - Review point redemption requests from REGULAR customers (or create a walk-in redemption).
  - **Approve** keeps the points reserved; **Mark Fulfilled** deducts the points from the ledger; **Reject** (requires reason) releases the reserved points back to the customer's available balance.

## 7. Exports & Shop Settings
- **Sales & GST CSV:** Exported directly from **Sales History** (`/admin/billing/history`) with Taxable, CGST, SGST, and Total GST columns.
- **Stock Summary CSV:** Exported directly from **Stock** (`/admin/stock`).
- **Rewards & Receipts CSV/XLSX/ZIP:** Exported directly from **Rewards** (`/admin/rewards`).
- **Settings (`/admin/settings`):** Update shop name, logo, address, phone, GSTIN, bank/UPI details, and quotation defaults.
