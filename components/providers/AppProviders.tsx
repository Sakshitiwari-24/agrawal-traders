"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { SessionProvider } from "next-auth/react";
import { t as translate, type Locale } from "@/config/i18n";

interface LanguageContextValue {
  locale: Locale;
  toggleLocale: () => void;
  t: (key: string) => string;
}

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const ToastContext = createContext<ToastContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>("en");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    try {
      // Hindi toggle removed from navbar: always use English and clear any saved Hindi preference.
      localStorage.removeItem("at_locale");
    } catch {
      // Ignore
    }
  }, []);

  const toggleLocale = () => {
    const next = locale === "en" ? "hi" : "en";
    setLocale(next);
    try {
      localStorage.setItem("at_locale", next);
    } catch {
      // Ignore
    }
  };

  const t = (key: string) => translate(locale, key);

  const toast = useCallback(
    (message: string, variant: ToastVariant = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3500);
    },
    []
  );

  return (
    <SessionProvider>
      <LanguageContext.Provider value={{ locale, toggleLocale, t }}>
        <ToastContext.Provider value={{ toast }}>
          {children}
          {toasts.length > 0 && (
            <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm print:hidden">
              {toasts.map((item) => {
                const styles =
                  item.variant === "error"
                    ? "bg-rose-700 text-white border-rose-800"
                    : item.variant === "info"
                    ? "bg-primary-900 text-white border-primary-950"
                    : "bg-emerald-700 text-white border-emerald-800";
                return (
                  <div
                    key={item.id}
                    onClick={() =>
                      setToasts((prev) => prev.filter((x) => x.id !== item.id))
                    }
                    className={`cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg transition-all ${styles}`}
                  >
                    {item.message}
                  </div>
                );
              })}
            </div>
          )}
        </ToastContext.Provider>
      </LanguageContext.Provider>
    </SessionProvider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within AppProviders");
  return ctx;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within AppProviders");
  return ctx;
}
