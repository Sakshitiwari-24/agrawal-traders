"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, ExternalLink } from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";

interface LedgerEntry {
  id: string;
  type: "EARN" | "REDEEM" | "ADJUST" | "EXPIRE";
  points: number;
  reason: string;
  createdAt: string;
  receipt?: { id: string; billNumber: string } | null;
  sale?: { id: string; invoiceNumber: string } | null;
}

interface CustomerSummaryData {
  customer: {
    id: string;
    name: string;
    phone: string;
    category: string;
  };
  balance: number;
  lockedPoints: number;
  availableBalance: number;
  lifetimePoints: number;
  earnedTotal: number;
  redeemedTotal: number;
  expiredTotal: number;
  expiringSoon: number;
  recentLedger: LedgerEntry[];
}

export function CustomerRewardSummaryDialog({
  customerId,
  onClose,
}: {
  customerId: string | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CustomerSummaryData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!customerId) {
      setData(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/rewards/ledger?summaryCustomerId=${encodeURIComponent(customerId)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load customer summary");
        if (active) setData(json.summary);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [customerId]);

  return (
    <Dialog
      open={Boolean(customerId)}
      onClose={onClose}
      title={data ? `Reward Summary — ${data.customer.name}` : "Customer Reward Summary"}
      maxWidth="max-w-3xl"
    >
      {loading ? (
        <div className="py-10 text-center text-sm text-slate-400">
          Loading reward summary...
        </div>
      ) : error ? (
        <div className="py-6 text-center text-sm text-red-600">{error}</div>
      ) : data ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 rounded-xl p-3 border border-slate-200">
            <div>
              <p className="font-semibold text-slate-900">{data.customer.name}</p>
              <p className="text-xs text-slate-500">
                {data.customer.phone} · ID: <span className="font-mono">{data.customer.id.slice(0, 10)}</span>
              </p>
            </div>
            <Link
              href={`/admin/customers/${data.customer.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-800 hover:underline"
            >
              Open Full Profile <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Current Balance</p>
              <p className="text-lg font-bold text-primary-900 mt-0.5">
                {data.balance} pts
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Available</p>
              <p className="text-lg font-bold text-emerald-700 mt-0.5">
                {data.availableBalance} pts
              </p>
              {data.lockedPoints > 0 && (
                <p className="text-[10px] text-amber-600">
                  {data.lockedPoints} locked in pending
                </p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Total Earned</p>
              <p className="text-lg font-bold text-emerald-700 mt-0.5">
                +{data.earnedTotal}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Total Redeemed</p>
              <p className="text-lg font-bold text-slate-700 mt-0.5">
                -{data.redeemedTotal}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[11px] text-slate-500">Expired</p>
              <p className="text-lg font-bold text-amber-600 mt-0.5">
                -{data.expiredTotal}
              </p>
              {data.expiringSoon > 0 && (
                <p className="text-[10px] text-amber-600">
                  {data.expiringSoon} expiring in 30d
                </p>
              )}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-primary-700" />
              Recent Ledger Activity
            </h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Points</TableHead>
                    <TableHead>Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentLedger.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-slate-400 py-6">
                        No reward transactions yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.recentLedger.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleDateString("en-IN")}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              tx.type === "EARN"
                                ? "success"
                                : tx.type === "REDEEM"
                                ? "info"
                                : tx.type === "EXPIRE"
                                ? "warning"
                                : "default"
                            }
                          >
                            {tx.type}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={`text-right font-semibold ${
                            tx.points >= 0 ? "text-emerald-700" : "text-red-600"
                          }`}
                        >
                          {tx.points >= 0 ? `+${tx.points}` : tx.points}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700">
                          {tx.reason}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
