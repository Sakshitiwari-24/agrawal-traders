"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";

interface AuditLogRow {
  id: string;
  userId: string | null;
  userName: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

const ACTION_FILTERS = [
  "ALL",
  "PRODUCT_UPDATE",
  "STOCK_ADJUST",
  "INVOICE_VOID",
  "PRODUCT_DELETE",
  "EXPENSE_ADD",
] as const;

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const fetchLogs = useCallback(async (action: string) => {
    setLoading(true);
    try {
      const qs = action === "ALL" ? "" : `?action=${encodeURIComponent(action)}`;
      const res = await fetch(`/api/audit-log${qs}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs(actionFilter);
  }, [actionFilter, fetchLogs]);

  const filtered = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.userName.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.entity.toLowerCase().includes(q) ||
      (l.details ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary-800" />
          <div>
            <h1 className="font-heading text-xl font-bold text-slate-900">
              Admin Audit Log
            </h1>
            <p className="text-xs text-slate-500">
              Immutable trail of price edits, stock adjustments, voids, deletions, and expenses
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchLogs(actionFilter)}
          disabled={loading}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {ACTION_FILTERS.map((act) => (
              <Button
                key={act}
                size="sm"
                variant={actionFilter === act ? "primary" : "outline"}
                onClick={() => setActionFilter(act)}
              >
                {act}
              </Button>
            ))}
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, entity, details..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading audit trail...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No audit events recorded yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((l) => {
                  const variant =
                    l.action.includes("DELETE") || l.action.includes("VOID")
                      ? "danger"
                      : l.action.includes("ADJUST")
                      ? "warning"
                      : "info";
                  return (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                        {new Date(l.createdAt).toLocaleString("en-IN")}
                      </TableCell>
                      <TableCell className="text-xs font-semibold">
                        {l.userName}
                      </TableCell>
                      <TableCell>
                        <Badge variant={variant}>{l.action}</Badge>
                      </TableCell>
                      <TableCell className="text-xs font-mono text-slate-600">
                        {l.entity}
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {l.details || "—"}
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
