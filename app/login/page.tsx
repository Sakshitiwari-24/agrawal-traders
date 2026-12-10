"use client";

import React, { useState } from "react";
import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Lock, Receipt, ShieldCheck, User, Wrench } from "lucide-react";
import { Button, Card, CardContent, Input } from "@/components/ui/primitives";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const doLogin = async (loginEmail: string, loginPassword: string) => {
    setLoading(true);
    setError("");
    const res = await signIn("credentials", {
      email: loginEmail,
      password: loginPassword,
      redirect: false,
    });
    setLoading(false);

    if (res?.error) {
      setError("Invalid email or password.");
      return;
    }

    const session = await getSession();
    const role = session?.user?.role;
    const target =
      role === "ADMIN" || role === "CASHIER" ? "/admin" : "/customer";
    router.replace(target);
    router.refresh();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doLogin(email, password);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-900 via-primary-800 to-slate-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-2xl border-slate-200">
        <CardContent className="p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-primary-800 text-accent-400 flex items-center justify-center mx-auto shadow">
              <Wrench className="w-6 h-6" />
            </div>
            <h1 className="font-heading text-2xl font-bold text-slate-900">
              Agrawal Traders
            </h1>
            <p className="text-xs text-slate-500">
              POS, Inventory &amp; Customer Portal
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@agrawaltraders.com"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full py-2.5">
              <Lock className="w-4 h-4" />
              <span>{loading ? "Signing in..." : "Sign In"}</span>
            </Button>
          </form>

          <div className="border-t border-slate-200 pt-4 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 text-center">
              Quick Demo Access
            </p>
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => doLogin("admin@shop.com", "admin123")}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-accent-600" />
                <span>Admin</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => doLogin("cashier@shop.com", "cashier123")}
              >
                <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                <span>Cashier</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => doLogin("customer@shop.com", "customer123")}
              >
                <User className="w-3.5 h-3.5 text-primary-700" />
                <span>Customer</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
