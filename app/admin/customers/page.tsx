"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  Edit3,
  Eye,
  History,
  IndianRupee,
  MessageCircle,
  Plus,
  Search,
} from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Dialog,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

type CustomerCategory = "REGULAR" | "OTHER" | "DEALER";

interface PaymentRow {
  id: string;
  amount: number;
  paymentMode: string;
  notes: string | null;
  createdAt: string;
}

interface CustomerRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  gstin: string | null;
  category: CustomerCategory;
  dealerDiscountPercent: number;
  creditLimit: number | null;
  udhaarBalance: number;
  user?: { id: string; email: string } | null;
  rewardAccount?: {
    pointsBalance: number;
    lifetimePoints: number;
  } | null;
  payments?: PaymentRow[];
  _count?: {
    sales: number;
    purchaseReceipts: number;
  };
}

function buildReminderUrl(c: CustomerRow, shopName: string): string {
  const digitsRaw = (c.phone ?? "").replace(/\D/g, "");
  const cleanPhone =
    digitsRaw.length === 10 ? `91${digitsRaw}` : digitsRaw;
  const text = `Namaste ${c.name}, gentle reminder from ${shopName}: your pending credit (Udhaar) balance is ${formatINR(
    c.udhaarBalance
  )}. Please arrange payment at your convenience. Thank you!`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}

function categoryBadgeVariant(cat: CustomerCategory) {
  if (cat === "REGULAR") return "success" as const;
  if (cat === "DEALER") return "info" as const;
  return "default" as const;
}

export default function CustomersPage() {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [shopName, setShopName] = useState("Agrawal Traders");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<"ALL" | CustomerCategory>("ALL");
  const [onlyUdhaar, setOnlyUdhaar] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRow | null>(
    null
  );
  const [savingForm, setSavingForm] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [category, setCategory] = useState<CustomerCategory>("OTHER");
  const [dealerDiscountPercent, setDealerDiscountPercent] = useState("0");
  const [creditLimit, setCreditLimit] = useState("");
  const [createLogin, setCreateLogin] = useState(false);
  const [loginPassword, setLoginPassword] = useState("");

  const [payCustomer, setPayCustomer] = useState<CustomerRow | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<CustomerRow | null>(
    null
  );
  const [payAmt, setPayAmt] = useState("");
  const [payMode, setPayMode] = useState("CASH");
  const [payNotes, setPayNotes] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        fetch("/api/customers"),
        fetch("/api/settings"),
      ]);
      const cData = await cRes.json();
      setCustomers(cData.customers ?? []);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData.settings?.shopName) setShopName(sData.settings.shopName);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customers.filter((c) => {
      if (catFilter !== "ALL" && c.category !== catFilter) return false;
      if (onlyUdhaar && c.udhaarBalance <= 0) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !(c.phone && c.phone.toLowerCase().includes(q)) &&
        !(c.email && c.email.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [customers, catFilter, query, onlyUdhaar]);

  const openAddDialog = () => {
    setEditingCustomer(null);
    setName("");
    setEmail("");
    setPhone("");
    setAddress("");
    setGstin("");
    setCategory("OTHER");
    setDealerDiscountPercent("0");
    setCreditLimit("");
    setCreateLogin(false);
    setLoginPassword("");
    setFormOpen(true);
  };

  const openEditDialog = (c: CustomerRow) => {
    setEditingCustomer(c);
    setName(c.name);
    setEmail(c.email ?? "");
    setPhone(c.phone ?? "");
    setAddress(c.address ?? "");
    setGstin(c.gstin ?? "");
    setCategory(c.category || "OTHER");
    setDealerDiscountPercent(String(c.dealerDiscountPercent ?? 0));
    setCreditLimit(c.creditLimit !== null ? String(c.creditLimit) : "");
    setCreateLogin(false);
    setLoginPassword("");
    setFormOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    try {
      const payload = {
        ...(editingCustomer ? { action: "edit", id: editingCustomer.id } : {}),
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || "",
        address: address.trim() || null,
        gstin: gstin.trim() || null,
        category,
        dealerDiscountPercent:
          category === "DEALER" ? Number(dealerDiscountPercent) || 0 : 0,
        creditLimit:
          category === "DEALER" && creditLimit.trim() !== ""
            ? Number(creditLimit)
            : null,
        createLogin: category === "REGULAR" ? createLogin : false,
        loginPassword:
          category === "REGULAR" && createLogin ? loginPassword : undefined,
      };

      const res = await fetch("/api/customers", {
        method: editingCustomer ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Failed to save customer", "error");
        return;
      }
      toast(
        editingCustomer ? "Customer updated!" : "Customer created!",
        "success"
      );
      setFormOpen(false);
      await load();
    } finally {
      setSavingForm(false);
    }
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payCustomer) return;
    const res = await fetch("/api/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: payCustomer.id,
        amount: Number(payAmt),
        paymentMode: payMode,
        notes: payNotes || null,
      }),
    });
    if (res.ok) {
      toast("Payment recorded!", "success");
      setPayCustomer(null);
      setPayAmt("");
      setPayNotes("");
      await load();
    } else {
      const data = await res.json().catch(() => ({}));
      toast(data.error || "Failed to record payment", "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Customers, Dealers &amp; Rewards
          </h1>
          <p className="text-xs text-slate-500">
            Manage REGULAR (loyalty eligible), OTHER, and DEALER accounts, Udhaar balances, and logins.
          </p>
        </div>
        <Button onClick={openAddDialog}>
          <Plus className="w-4 h-4" />
          <span>Add Customer</span>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 items-center">
            {(["ALL", "REGULAR", "OTHER", "DEALER"] as const).map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={catFilter === cat ? "primary" : "outline"}
                onClick={() => setCatFilter(cat)}
              >
                {cat === "ALL" ? "All Categories" : cat}
              </Button>
            ))}
            <Button
              size="sm"
              variant={onlyUdhaar ? "accent" : "outline"}
              onClick={() => setOnlyUdhaar((v) => !v)}
            >
              With Udhaar Only
            </Button>
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone, email..."
              className="pl-9"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading customers...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Rewards / Terms</TableHead>
                  <TableHead>Udhaar Balance</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-slate-400 py-8"
                    >
                      No customers match your filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link
                          href={`/admin/customers/${c.id}`}
                          className="font-semibold text-primary-900 hover:underline"
                        >
                          {c.name}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {c.phone ?? "—"}
                          {c.email ? ` • ${c.email}` : ""}
                        </div>
                        {c.address && (
                          <div className="text-[11px] text-slate-400">
                            {c.address}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1 items-start">
                          <Badge variant={categoryBadgeVariant(c.category)}>
                            {c.category}
                          </Badge>
                          {c.user && (
                            <span className="text-[10px] text-emerald-700 font-medium">
                              Portal login active
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">
                        {c.category === "REGULAR" ? (
                          <div className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <Award className="w-3.5 h-3.5" />
                            <span>
                              {c.rewardAccount?.pointsBalance ?? 0} pts
                            </span>
                          </div>
                        ) : c.category === "DEALER" ? (
                          <div className="space-y-0.5 text-blue-900">
                            <div className="font-semibold">
                              {c.dealerDiscountPercent}% discount
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Limit:{" "}
                              {c.creditLimit !== null
                                ? formatINR(c.creditLimit)
                                : "No limit"}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Standard</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={c.udhaarBalance > 0 ? "danger" : "success"}
                        >
                          {formatINR(c.udhaarBalance)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1 whitespace-nowrap">
                        <Link href={`/admin/customers/${c.id}`}>
                          <Button size="sm" variant="outline">
                            <Eye className="w-3.5 h-3.5" />
                            <span>Profile</span>
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditDialog(c)}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </Button>
                        {c.udhaarBalance > 0 && c.phone && (
                          <a
                            href={buildReminderUrl(c, shopName)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block"
                          >
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Remind</span>
                            </Button>
                          </a>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setHistoryCustomer(c)}
                        >
                          <History className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPayCustomer(c)}
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                          <span>Pay</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Customer Dialog */}
      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCustomer ? `Edit Customer — ${editingCustomer.name}` : "Add Customer"}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveCustomer} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Full Name *
              </label>
              <Input
                required
                placeholder="Customer / Firm Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Phone *
              </label>
              <Input
                required
                placeholder="10-digit mobile"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Category *
              </label>
              <Select
                required
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as CustomerCategory)
                }
              >
                <option value="REGULAR">REGULAR (Rewards &amp; Login)</option>
                <option value="OTHER">OTHER (Standard)</option>
                <option value="DEALER">DEALER (Trade Discount)</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Email {category === "REGULAR" && createLogin ? "*" : "(Optional)"}
              </label>
              <Input
                type="email"
                required={category === "REGULAR" && createLogin}
                placeholder="customer@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {category === "DEALER" && (
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-blue-50 border border-blue-200">
              <div>
                <label className="block text-xs font-semibold text-blue-900 mb-1">
                  Dealer Discount (%)
                </label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={dealerDiscountPercent}
                  onChange={(e) => setDealerDiscountPercent(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-blue-900 mb-1">
                  Credit Limit (₹ Optional)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="100"
                  placeholder="e.g. 50000"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                />
              </div>
            </div>
          )}

          {category === "REGULAR" && !editingCustomer?.user && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createLogin}
                  onChange={(e) => setCreateLogin(e.target.checked)}
                />
                <span>Create / Link Customer Portal Login (for My Rewards)</span>
              </label>
              {createLogin && (
                <Input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Initial login password (min 8 chars)"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Site / Address
              </label>
              <Input
                placeholder="Site / City"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                GSTIN (Optional)
              </label>
              <Input
                placeholder="Customer GSTIN"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
              />
            </div>
          </div>

          <Button type="submit" disabled={savingForm} className="w-full">
            {savingForm
              ? "Saving..."
              : editingCustomer
              ? "Save Changes"
              : "Create Customer"}
          </Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(payCustomer)}
        onClose={() => setPayCustomer(null)}
        title={`Receive Payment — ${payCustomer?.name ?? ""}`}
      >
        <form onSubmit={handlePay} className="space-y-3">
          <Input
            required
            type="number"
            min="1"
            step="0.01"
            placeholder="Amount (₹)"
            value={payAmt}
            onChange={(e) => setPayAmt(e.target.value)}
          />
          <Select value={payMode} onChange={(e) => setPayMode(e.target.value)}>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="BANK">Bank Transfer</option>
          </Select>
          <Input
            placeholder="Notes (Optional)"
            value={payNotes}
            onChange={(e) => setPayNotes(e.target.value)}
          />
          <Button type="submit" className="w-full">
            Record Payment
          </Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={`Payment History — ${historyCustomer?.name ?? ""}`}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-lg">
            <span className="text-slate-600">Current Udhaar Balance</span>
            <Badge
              variant={
                (historyCustomer?.udhaarBalance ?? 0) > 0 ? "danger" : "success"
              }
            >
              {formatINR(historyCustomer?.udhaarBalance ?? 0)}
            </Badge>
          </div>
          {!historyCustomer?.payments || historyCustomer.payments.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">
              No payments recorded yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyCustomer.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs text-slate-500">
                      {new Date(p.createdAt).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {p.paymentMode}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {p.notes || "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-700">
                      {formatINR(p.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Dialog>
    </div>
  );
}
