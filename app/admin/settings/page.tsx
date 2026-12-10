"use client";

import React, { useEffect, useState } from "react";
import { Award, Download, ImagePlus, Save } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui/primitives";

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [shopName, setShopName] = useState("Agrawal Traders");
  const [logoUrl, setLogoUrl] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [bankDetails, setBankDetails] = useState("");
  const [upiId, setUpiId] = useState("");
  const [invoicePrefix, setInvoicePrefix] = useState("AT");
  const [invoiceFooter, setInvoiceFooter] = useState("");
  const [quotationPrefix, setQuotationPrefix] = useState("QT");
  const [defaultValidityDays, setDefaultValidityDays] = useState("15");
  const [defaultTerms, setDefaultTerms] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);

  // Rewards Program Settings
  const [rwEnabled, setRwEnabled] = useState(true);
  const [rwPointsPerRupee, setRwPointsPerRupee] = useState("0.01");
  const [rwPointValue, setRwPointValue] = useState("1");
  const [rwMinRedeem, setRwMinRedeem] = useState("50");
  const [rwMaxPct, setRwMaxPct] = useState("25");
  const [rwExpiryMonths, setRwExpiryMonths] = useState("12");
  const [savingRewards, setSavingRewards] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (!d.settings) return;
        setShopName(d.settings.shopName ?? "");
        setLogoUrl(d.settings.logoUrl ?? "");
        setAddress(d.settings.address ?? "");
        setPhone(d.settings.phone ?? "");
        setEmail(d.settings.email ?? "");
        setGstin(d.settings.gstin ?? "");
        setBankDetails(d.settings.bankDetails ?? "");
        setUpiId(d.settings.upiId ?? "");
        setInvoicePrefix(d.settings.invoicePrefix ?? "AT");
        setInvoiceFooter(d.settings.invoiceFooter ?? "");
        setQuotationPrefix(d.settings.quotationPrefix ?? "QT");
        setDefaultValidityDays(String(d.settings.defaultValidityDays ?? 15));
        setDefaultTerms(d.settings.defaultTerms ?? "");
      });
    fetch("/api/rewards/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.settings) return;
        setRwEnabled(Boolean(d.settings.isEnabled));
        setRwPointsPerRupee(String(d.settings.pointsPerRupee ?? 0.01));
        setRwPointValue(String(d.settings.pointValueInRupees ?? 1));
        setRwMinRedeem(String(d.settings.minPointsToRedeem ?? 50));
        setRwMaxPct(String(d.settings.maxRedeemPercentPerBill ?? 25));
        setRwExpiryMonths(String(d.settings.expiryMonths ?? 12));
      });
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setLogoUrl(data.url);
        toast("Shop logo uploaded!", "success");
      } else {
        toast(data.error || "Logo upload failed", "error");
      }
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName,
          logoUrl: logoUrl.trim() || null,
          address,
          phone,
          email,
          gstin,
          bankDetails,
          upiId,
          invoicePrefix,
          invoiceFooter,
          quotationPrefix,
          defaultValidityDays: Number(defaultValidityDays) || 15,
          defaultTerms,
        }),
      });
      if (res.ok) {
        toast("Shop & quotation settings saved!", "success");
      } else {
        toast("Failed to save settings", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRewards = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRewards(true);
    try {
      const res = await fetch("/api/rewards/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isEnabled: rwEnabled,
          pointsPerRupee: Number(rwPointsPerRupee) || 0,
          pointValueInRupees: Number(rwPointValue) || 1,
          minPointsToRedeem: Number(rwMinRedeem) || 0,
          maxRedeemPercentPerBill: Number(rwMaxPct) || 0,
          expiryMonths: Number(rwExpiryMonths) || 0,
        }),
      });
      if (res.ok) {
        toast("Rewards program settings saved!", "success");
      } else {
        const d = await res.json().catch(() => ({}));
        toast(d.error || "Failed to save rewards settings", "error");
      }
    } finally {
      setSavingRewards(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold text-slate-900">
          Shop, Invoice &amp; Quotation Settings
        </h1>
        <p className="text-xs text-slate-500">
          Printed invoices and quotations use these business, bank, UPI, validity, and terms defaults.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Shop Profile &amp; Defaults</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            {/* Logo Upload */}
            <div className="flex items-center gap-4 p-3 rounded-xl border border-slate-200 bg-slate-50">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Shop logo"
                  className="w-16 h-16 rounded-lg object-contain border border-slate-200 bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-lg border border-dashed border-slate-300 bg-white text-slate-400 flex items-center justify-center shrink-0">
                  <ImagePlus className="w-5 h-5" />
                </div>
              )}
              <div className="flex-1 space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Shop Logo (for printable quotations &amp; bills)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleLogoUpload}
                  className="block w-full text-xs text-slate-600"
                />
                <Input
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder={uploadingLogo ? "Uploading logo..." : "Or paste logo URL..."}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Shop Name
                </label>
                <Input
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Phone / WhatsApp
                </label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Email
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  GSTIN
                </label>
                <Input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  UPI ID
                </label>
                <Input
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Address
                </label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Bank Details (shown on printed quotations)
              </label>
              <Input
                value={bankDetails}
                onChange={(e) => setBankDetails(e.target.value)}
                placeholder="Bank Name | A/C No. | IFSC | Branch"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Invoice Prefix
                </label>
                <Input
                  value={invoicePrefix}
                  onChange={(e) => setInvoicePrefix(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Quotation Prefix
                </label>
                <Input
                  value={quotationPrefix}
                  onChange={(e) => setQuotationPrefix(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Default Validity (Days)
                </label>
                <Input
                  type="number"
                  min="1"
                  max="365"
                  value={defaultValidityDays}
                  onChange={(e) => setDefaultValidityDays(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Invoice Footer / Terms
              </label>
              <Input
                value={invoiceFooter}
                onChange={(e) => setInvoiceFooter(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Default Quotation Terms &amp; Conditions
              </label>
              <textarea
                rows={4}
                value={defaultTerms}
                onChange={(e) => setDefaultTerms(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-600"
              />
            </div>

            <Button type="submit" disabled={saving || uploadingLogo}>
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving..." : "Save Settings"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="w-4 h-4 text-accent-500" />
            <span>Loyalty &amp; Rewards Program Settings</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveRewards} className="space-y-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={rwEnabled}
                onChange={(e) => setRwEnabled(e.target.checked)}
              />
              <span>Rewards Program Active (applies to REGULAR customers)</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Points per ₹1 spent (0.01 = 1 pt/₹100)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.001"
                  value={rwPointsPerRupee}
                  onChange={(e) => setRwPointsPerRupee(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  1 Point Value (₹)
                </label>
                <Input
                  type="number"
                  min="0.01"
                  step="0.1"
                  value={rwPointValue}
                  onChange={(e) => setRwPointValue(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Min Points to Redeem
                </label>
                <Input
                  type="number"
                  min="0"
                  value={rwMinRedeem}
                  onChange={(e) => setRwMinRedeem(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Max Redeem % Per Bill
                </label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={rwMaxPct}
                  onChange={(e) => setRwMaxPct(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Expiry (Months, 0 = Never)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={rwExpiryMonths}
                  onChange={(e) => setRwExpiryMonths(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" disabled={savingRewards}>
              <Save className="w-4 h-4" />
              <span>{savingRewards ? "Saving..." : "Save Rewards Rules"}</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Data Backup &amp; Export</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            Export a complete JSON snapshot of products, stock movements, customers, suppliers, quotations, invoices, and quotes.
          </p>
          <a href="/api/backup" download className="shrink-0">
            <Button type="button" variant="outline">
              <Download className="w-4 h-4" />
              <span>Download Full Backup (JSON)</span>
            </Button>
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
