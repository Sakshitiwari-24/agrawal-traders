"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  SlidersHorizontal,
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

interface MovementDetail {
  id: string;
  type: "IN" | "OUT" | "ADJUST";
  quantity: number;
  balanceAfter: number;
  reason: string | null;
  reference: string | null;
  isCancelled?: boolean;
  cancelReason?: string | null;
  createdAt: string;
  user: { name: string; email: string } | null;
}

interface ProductDetail {
  id: string;
  name: string;
  sku: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  minStockLevel: number;
  category: { name: string };
  brand: { name: string } | null;
}

export default function ProductStockHistoryPage() {
  const params = useParams<{ productId: string }>();
  const productId = params?.productId ?? "";
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [currentStock, setCurrentStock] = useState(0);
  const [movements, setMovements] = useState<MovementDetail[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    fetch(`/api/stock/${productId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setProduct(data.product ?? null);
          setCurrentStock(data.currentStock ?? 0);
          setMovements(data.movements ?? []);
        }
      })
      .finally(() => setLoading(false));
  }, [productId]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/stock">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              <span>All Stock</span>
            </Button>
          </Link>
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900">
              {product ? product.name : "Product Movement History"}
            </h1>
            {product && (
              <p className="text-xs text-slate-500 font-mono">
                SKU: {product.sku} • {product.category?.name} •{" "}
                {product.brand?.name ?? "No brand"} • Buy:{" "}
                {formatINR(product.purchasePrice)} • Sell:{" "}
                {formatINR(product.sellingPrice)}
              </p>
            )}
          </div>
        </div>
        {product && (
          <Badge
            variant={
              currentStock <= 0
                ? "danger"
                : currentStock <= product.minStockLevel
                ? "warning"
                : "success"
            }
          >
            Current Stock: {currentStock} {product.unit}
          </Badge>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Full StockMovement Ledger ({movements.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading movement history...
            </div>
          ) : !product ? (
            <div className="p-8 text-center text-sm text-rose-600">
              Product not found.
            </div>
          ) : movements.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No stock movements recorded for this product yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date &amp; Time</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Balance After</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((m) => {
                  const badgeVariant =
                    m.type === "IN"
                      ? "success"
                      : m.type === "OUT"
                      ? "danger"
                      : "warning";
                  return (
                    <TableRow
                      key={m.id}
                      className={m.isCancelled ? "opacity-55 bg-slate-50/70" : undefined}
                    >
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {new Date(m.createdAt).toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={badgeVariant}>
                            <span className="inline-flex items-center gap-1">
                              {m.type === "IN" ? (
                                <ArrowDownLeft className="w-3 h-3" />
                              ) : m.type === "OUT" ? (
                                <ArrowUpRight className="w-3 h-3" />
                              ) : (
                                <SlidersHorizontal className="w-3 h-3" />
                              )}
                              {m.type}
                            </span>
                          </Badge>
                          {m.isCancelled && <Badge variant="danger">Cancelled</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                        <span
                          className={`${
                            m.isCancelled ? "line-through text-slate-400" : ""
                          } ${
                            m.isCancelled
                              ? ""
                              : m.quantity > 0
                              ? "text-emerald-700"
                              : m.quantity < 0
                              ? "text-rose-700"
                              : "text-slate-600"
                          }`}
                        >
                          {m.quantity > 0 ? `+${m.quantity}` : m.quantity}{" "}
                          {product.unit}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-bold text-slate-900 tabular-nums">
                        {m.balanceAfter} {product.unit}
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        <div>{m.reason || "—"}</div>
                        {m.isCancelled && m.cancelReason && (
                          <div className="text-[11px] text-rose-600">
                            Cancelled: {m.cancelReason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-slate-500">
                        {m.reference || "—"}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {m.user?.name || "System"}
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
