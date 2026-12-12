import React from "react";
import { AppShell, type NavLinkItem } from "@/components/app-shell/AppShell";

const ADMIN_NAV: NavLinkItem[] = [
  {
    href: "/admin",
    label: "Dashboard",
    labelKey: "nav_dashboard",
    icon: "dashboard",
    roles: ["ADMIN", "CASHIER"],
  },
  {
    href: "/admin/inventory",
    label: "Inventory",
    labelKey: "nav_inventory",
    icon: "inventory",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/quotations",
    label: "Quotations",
    labelKey: "nav_quotations",
    icon: "quotes",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/billing",
    label: "Billing (POS)",
    labelKey: "nav_pos",
    icon: "pos",
    roles: ["ADMIN", "CASHIER"],
  },
  {
    href: "/admin/stock",
    label: "Stock",
    labelKey: "nav_stock_ledger",
    icon: "orders",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/suppliers",
    label: "Suppliers",
    labelKey: "nav_suppliers",
    icon: "suppliers",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/customers",
    label: "Customers",
    labelKey: "nav_customers",
    icon: "customers",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/rewards",
    label: "Rewards",
    labelKey: "nav_rewards",
    icon: "rewards",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/rewards/redeem",
    label: "Redeem",
    labelKey: "nav_redeem",
    icon: "rewards",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/reports",
    label: "Reports",
    labelKey: "nav_reports",
    icon: "reports",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/enquiries",
    label: "Enquiries",
    labelKey: "nav_enquiries",
    icon: "quotes",
    roles: ["ADMIN"],
  },
  {
    href: "/admin/billing/history",
    label: "Sales History",
    labelKey: "nav_sales_history",
    icon: "invoices",
    roles: ["ADMIN", "CASHIER"],
  },
  {
    href: "/admin/settings",
    label: "Settings",
    labelKey: "nav_settings",
    icon: "settings",
    roles: ["ADMIN"],
  },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell
      roleTitle="Admin & POS Portal"
      roleTitleKey="portal_admin"
      navItems={ADMIN_NAV}
    >
      {children}
    </AppShell>
  );
}
