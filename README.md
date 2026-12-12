# Agrawal Traders — POS, Inventory, Quotations & Rewards

Production-ready web application for **Agrawal Traders** (Hardware & Sanitaryware Shop — GST & INR).

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma · PostgreSQL · NextAuth (credentials) · Recharts

## Modules
- **Authentication & Roles:** `ADMIN`, `CASHIER`, `CUSTOMER` with route & API middleware protection.
- **Inventory (`/admin/inventory`):** Unified Products, Brands, and Categories tabs (`?tab=products|brands|categories`) with image upload, safe-delete checks, and CSV/XLSX Import & Export.
- **Stock (`/admin/stock`):** Movement-derived stock (`IN` / `OUT` / `ADJUST`), Stock In, manual Stock Adjustment with reason, product movement history, and Stock Summary CSV export.
- **Quotations (`/admin/quotations`):** Single or brand-split quotations, revisions, printable PDF, WhatsApp share, and 1-click **Convert to Sale**.
- **POS & Sales History (`/admin/pos`, `/admin/billing`, `/admin/billing/history`):** GST billing, offline POS queue, Add Sale, Admin-only Edit (stock & rewards delta reconciliation), Soft Delete with mandatory reason, Restore, and Sales/GST CSV export.
- **Customers & Rewards (`/admin/customers`, `/admin/rewards`, `/admin/rewards/redeem`):** `REGULAR` (loyalty points, receipt upload/edit/withdraw, point redemption requests with reservation ledger, CSV/XLSX/ZIP exports), `OTHER`, and `DEALER` (trade discount & credit limit).
- **Customer Portal (`/customer`):** Read-only catalogue, calculators, enquiries, receipt uploads & management, and reward redemption requests (`REGULAR` only).
- **Health (`/api/health`):** Production readiness & database health check.

## Run Locally
```bash
cp .env.example .env        # then edit DATABASE_URL, NEXTAUTH_SECRET
npm install
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

No local PostgreSQL? `npm run db:local` starts an embedded PostgreSQL (PGlite) on `127.0.0.1:5432` and applies all migrations in `prisma/migrations/`.

Demo logins (development seed only):
- Admin: `admin@shop.com` / `admin123`
- Cashier: `cashier@shop.com` / `cashier123`
- Customer: `customer@shop.com` / `customer123`

## Environment Variables
`DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `CRON_SECRET` (see `.env.example`).

## Deployment
- **Ubuntu VPS (recommended for production):** See [`DEPLOY.md`](./DEPLOY.md) for Node.js 20, PostgreSQL 16, `npx prisma migrate deploy`, PM2, Nginx, and Let's Encrypt SSL setup.
- **Vercel:** Requires a hosted PostgreSQL `DATABASE_URL` (e.g. Neon). Run `npx prisma migrate deploy` against your hosted DB before deploying; local disk uploads are ephemeral on serverless Vercel.
