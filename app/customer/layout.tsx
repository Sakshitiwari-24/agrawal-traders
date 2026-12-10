import React from "react";
import { getServerSession } from "next-auth";
import { AppShell, type NavLinkItem } from "@/components/app-shell/AppShell";
import { authOptions } from "@/lib/auth";
import { resolveCustomerForUser } from "@/lib/rewards-server";

const BASE_CUSTOMER_NAV: NavLinkItem[] = [
  {
    href: "/customer",
    label: "Catalogue",
    labelKey: "nav_catalogue",
    icon: "catalogue",
  },
  {
    href: "/customer/enquiries",
    label: "My Enquiries",
    labelKey: "nav_my_enquiries",
    icon: "quotes",
  },
  {
    href: "/customer/orders",
    label: "My Orders",
    labelKey: "nav_orders",
    icon: "orders",
  },
  {
    href: "/customer/calculators",
    label: "Calculators",
    labelKey: "nav_calculators",
    icon: "calculators",
  },
];

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  const customer = session?.user
    ? await resolveCustomerForUser(session.user)
    : null;
  const isRegular = customer?.category === "REGULAR";

  const navItems: NavLinkItem[] = isRegular
    ? [
        ...BASE_CUSTOMER_NAV,
        {
          href: "/customer/rewards",
          label: "My Rewards",
          labelKey: "nav_my_rewards",
          icon: "rewards",
        },
        {
          href: "/customer/rewards/upload",
          label: "Upload Receipt",
          labelKey: "nav_upload_receipt",
          icon: "upload",
        },
      ]
    : BASE_CUSTOMER_NAV;

  return (
    <AppShell
      roleTitle="Customer Portal"
      roleTitleKey="portal_customer"
      navItems={navItems}
    >
      {children}
    </AppShell>
  );
}
