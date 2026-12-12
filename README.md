# Agrawal Traders — POS, Inventory, Quotations & Rewards (Temporary README)

> **Temporary README.** Work in progress; this file will be replaced with full documentation later.

Web application for a hardware & sanitaryware shop.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma · PostgreSQL · NextAuth (credentials) · Recharts

## Modules
- Login with roles: ADMIN, CASHIER, CUSTOMER
- Products, categories, brands, suppliers
- Stock ledger (cancel-only, never deleted)
- POS billing with GST invoices (A4 / 80mm), void with stock restore
- Quotations (single or brand-split, revisions, convert to bill)
- Customers: R EGULAR (rewards), OTHER, DEALER (trade discount)
- Rewards: receipt upload, admin review, points redeem/earn/expire
- Reports with CSV export, audit log, `/api/health`

## Run locally
```bash
cp .env.example .env        # then edit DATABASE_URL, NEXTAUTH_SECRET
npm install
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

No local PostgreSQL? `npm run db:local` starts an embedded one (PGlite) on port 5432.

Demo logins (development seed only):
- Admin: `admin@shop.com` / `admin123`
- Cashier: `cashier@shop.com` / `cashier123`
- Customer: `customer@shop.com` / `customer123`

## Environment variables
`DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `CRON_SECRET` (see `.env.example`).

## Deployment notes
- **Vercel:** requires a hosted PostgreSQL `DATABASE_URL`. Uploaded receipts/images are written to the local disk, which is read-only/ephemeral on Vercel, so uploads will not persist there.
- **Ubuntu VPS (recommended for production):** see `DEPLOY.md`.
