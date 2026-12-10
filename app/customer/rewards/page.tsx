"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  TrendingUp,
  Upload,
  XCircle,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface RewardTx {
  id: string;
  type: "EARN" | "REDEEM" | "ADJUST" | "EXPIRE";
  points: number;
  reason: string;
  expiresAt: string | null;
  createdAt: string;
}

interface ReceiptItem {
  id: string;
  billNumber: string;
  purchaseDate: string;
  claimedAmount: number;
  approvedAmount: number | null;
  pointsAwarded: number | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  reviewedAt: string | null;
  imageUrl: string;
}

interface RewardsMePayload {
  customer: {
    id: string;
    name: string;
    phone: string;
    category: string;
  };
  account: {
    pointsBalance: number;
    lifetimePoints: number;
  };
  expiringSoon: number;
  settings: {
    isEnabled: boolean;
    pointsPerRupee: number;
    pointValueInRupees: number;
    minPointsToRedeem: number;
    maxRedeemPercentPerBill: number;
    expiryMonths: number;
  };
  transactions: RewardTx[];
  receipts: ReceiptItem[];
  notifications: ReceiptItem[];
}

export default function CustomerRewardsPage() {
  const [data, setData] = useState<RewardsMePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/rewards/me");
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading your rewards summary...
      </div>
    );
  }

  if (forbidden || !data) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <Award className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="font-heading text-lg font-bold text-slate-900">
            Rewards Not Available
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            The loyalty rewards portal is available only for Regular customer accounts. Please contact Agrawal Traders if you would like to enroll.
          </p>
          <Link href="/customer">
            <Button variant="outline" size="sm">
              Back to Catalogue
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const pointRupees =
    Math.round(
      data.account.pointsBalance * data.settings.pointValueInRupees * 100
    ) / 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            My Rewards
          </h1>
          <p className="text-xs text-slate-500">
            Earn{" "}
            <strong>
              {Math.round(data.settings.pointsPerRupee * 100)} pt(s)
            </strong>{" "}
            per ₹100 spent • 1 pt = {formatINR(data.settings.pointValueInRupees)} • Min{" "}
            {data.settings.minPointsToRedeem} pts to redeem
          </p>
        </div>
        <Link href="/customer/rewards/upload">
          <Button variant="accent">
            <Upload className="w-4 h-4" />
            <span>Upload Purchase Receipt</span>
          </Button>
        </Link>
      </div>

      {!data.settings.isEnabled && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800">
          Notice: The rewards program is currently paused. Your existing points balance remains safe.
        </div>
      )}

      {/* Recent Receipt Review Status Notifications */}
      {data.notifications.length > 0 && (
        <div className="space-y-2">
          {data.notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-3 ${
                n.status === "APPROVED"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-900"
              }`}
            >
              {n.status === "APPROVED" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <div className="font-semibold">
                  Receipt #{n.billNumber} was {n.status}
                  {n.status === "APPROVED" &&
                    ` — +${n.pointsAwarded ?? 0} points credited!`}
                </div>
                {n.status === "REJECTED" && n.rejectionReason && (
                  <div className="mt-0.5">Reason: {n.rejectionReason}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Available Points Balance</p>
              <p className="font-heading text-2xl font-bold text-primary-900 mt-1">
                {data.account.pointsBalance} pts
              </p>
              <p className="text-[11px] text-emerald-700 font-medium">
                Value: {formatINR(pointRupees)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-800 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Lifetime Earned Points</p>
              <p className="font-heading text-2xl font-bold text-emerald-700 mt-1">
                {data.account.lifetimePoints} pts
              </p>
              <p className="text-[11px] text-slate-400">All-time rewards</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Expiring Within 30 Days</p>
              <p className="font-heading text-2xl font-bold text-amber-600 mt-1">
                {data.expiringSoon} pts
              </p>
              <p className="text-[11px] text-slate-400">
                {data.settings.expiryMonths > 0
                  ? `${data.settings.expiryMonths}-month validity`
                  : "Points do not expire"}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              {data.expiringSoon > 0 ? (
                <AlertCircle className="w-5 h-5" />
              ) : (
                <Clock className="w-5 h-5" />
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Points Ledger History */}
      <Card>
        <CardHeader>
          <CardTitle>Points History ({data.transactions.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No points earned or redeemed yet. Upload a store receipt or shop at POS to start earning!
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Points</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.transactions.map((tx) => {
                  const badgeVariant =
                    tx.type === "EARN"
                      ? "success"
                      : tx.type === "REDEEM"
                      ? "info"
                      : tx.type === "EXPIRE"
                      ? "danger"
                      : "warning";
                  return (
                    <TableRow key={tx.id}>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        <Badge variant={badgeVariant}>{tx.type}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {tx.reason}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400 whitespace-nowrap">
                        {tx.expiresAt
                          ? new Date(tx.expiresAt).toLocaleDateString("en-IN")
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            tx.points >= 0 ? "text-emerald-700" : "text-rose-700"
                          }
                        >
                          {tx.points > 0 ? `+${tx.points}` : tx.points}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
