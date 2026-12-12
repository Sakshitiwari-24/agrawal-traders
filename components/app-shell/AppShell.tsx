"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import {
  Award,
  Calculator,
  ClipboardList,
  Download,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Store,
  Upload,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/providers/AppProviders";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export interface NavLinkItem {
  href: string;
  label: string;
  labelKey?: string;
  icon:
    | "dashboard"
    | "pos"
    | "inventory"
    | "invoices"
    | "customers"
    | "quotes"
    | "settings"
    | "catalogue"
    | "orders"
    | "calculators"
    | "rewards"
    | "upload";
  roles?: ("ADMIN" | "CASHIER" | "CUSTOMER")[];
  badgeCount?: number;
}

const ICON_MAP: Record<NavLinkItem["icon"], React.ElementType> = {
  dashboard: LayoutDashboard,
  pos: ShoppingCart,
  inventory: Package,
  invoices: Receipt,
  customers: Users,
  quotes: ClipboardList,
  settings: Settings,
  catalogue: Store,
  orders: FileText,
  calculators: Calculator,
  rewards: Award,
  upload: Upload,
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function AppShell({
  roleTitle,
  roleTitleKey,
  navItems,
  children,
}: {
  roleTitle: string;
  roleTitleKey?: string;
  navItems: NavLinkItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const resolvedRoleTitle = roleTitleKey ? t(roleTitleKey) : roleTitle;

  const SidebarContent = (
    <div className="flex flex-col h-full bg-primary-900 text-slate-100">
      <div className="px-4 py-4 border-b border-primary-800 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-accent-500 text-white flex items-center justify-center shrink-0">
          <Wrench className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="font-heading font-bold text-sm text-white truncate">
            Agrawal Traders
          </div>
          <div className="text-[11px] text-primary-200 truncate">{resolvedRoleTitle}</div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems
          .filter(
            (item) =>
              !item.roles ||
              !session?.user?.role ||
              item.roles.includes(session.user.role)
          )
          .map((item) => {
          const Icon = ICON_MAP[item.icon];
          const active =
            item.href === "/admin" || item.href === "/customer"
              ? pathname === item.href
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                active
                  ? "bg-accent-500 text-white shadow-sm"
                  : "text-slate-200 hover:bg-primary-800 hover:text-white"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate flex-1">
                {item.labelKey ? t(item.labelKey) : item.label}
              </span>
              {typeof item.badgeCount === "number" && item.badgeCount > 0 && (
                <span className="ml-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-amber-400 text-slate-900">
                  {item.badgeCount > 99 ? "99+" : item.badgeCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-primary-800 space-y-2">
        <div className="px-3 py-2 rounded-lg bg-primary-800/60 text-xs">
          <div className="font-semibold text-white truncate">
            {session?.user?.name ?? "User"}
          </div>
          <div className="text-primary-200 truncate">{session?.user?.email}</div>
        </div>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-primary-800 hover:bg-red-600 text-xs font-semibold text-white transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>{t("sign_out")}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-100 print:bg-white">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen print:hidden">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer (Sheet) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-900/60 backdrop-blur-sm flex"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-64 h-full relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 text-white p-1.5 rounded-lg bg-primary-800"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-heading font-semibold text-slate-900 text-sm sm:text-base">
              {resolvedRoleTitle}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstall}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-accent-500 hover:bg-accent-600 text-xs font-semibold text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t("install_app")}</span>
              </button>
            )}
            <Badge variant={session?.user?.role === "ADMIN" ? "warning" : "info"}>
              {session?.user?.role ?? "USER"}
            </Badge>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              title={t("sign_out")}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t("sign_out")}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
