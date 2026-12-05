# Agrawal Traders — Hardware & Sanitaryware Website

A mobile-first, production-ready website for **Agrawal Traders** built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase** (plus a standalone **PHP 8+ & MySQL** version in `php-version/`).

## 1. Local Setup (Next.js)
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Supabase keys:
   ```bash
   cp .env.example .env.local
   ```
3. Edit `config/shop.ts` with your shop address, phone, WhatsApp number, timings, and GSTIN.
4. Run the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## 2. Supabase Setup
1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/schema.sql`.
3. Run `supabase/seed.sql` to populate 6 main departments, nested sub-categories, 19 brands, units, attributes, and 62 sample products.
4. Create an admin user in **Authentication → Users**, then insert their `id` and `email` into `public.admin_users`.

## 3. Vercel Deployment
1. Push this repository to GitHub/GitLab.
2. Import the project in [vercel.com](https://vercel.com).
3. Add environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`).
4. Click **Deploy**.
