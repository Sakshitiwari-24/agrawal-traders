"use client";

import React, { useEffect, useState } from "react";
import { Banknote, Calculator, Plus, Trash2, Wallet } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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

interface ExpenseRow {
  id: string;
  title: string;
  category: string;
  amount: number;
  paymentMode: string;
  notes: string | null;
  expenseDate: string;
}

interface DayClosingRow {
  id: string;
  closingDate: string;
  openingCash: number;
  cashSales: number;
  cashExpenses: number;
  expectedCash: number;
  actualCash: number;
  variance: number;
  notes: string | null;
  createdAt: string;
}

const EXPENSE_CATEGORIES = [
  "Rent",
  "Electricity",
  "Transport",
  "Salary",
  "Maintenance",
  "Misc",
] as const;

export default function ExpensesAndClosingPage() {
  const [tab, setTab] = useState<"expenses" | "closing">("expenses");
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [closings, setClosings] = useState<DayClosingRow[]>([]);
  const [catFilter, setCatFilter] = useState("ALL");

  // Add Expense state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Transport");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [notes, setNotes] = useState("");
  const [savingExpense, setSavingExpense] = useState(false);

  // Day-End Cash Closing state
  const [closingDate, setClosingDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [openingCash, setOpeningCash] = useState("0");
  const [cashSales, setCashSales] = useState("0");
  const [cashExpenses, setCashExpenses] = useState("0");
  const [actualCash, setActualCash] = useState("0");
  const [closingNotes, setClosingNotes] = useState("");
  const [savingClosing, setSavingClosing] = useState(false);

  const load = async () => {
    const res = await fetch("/api/expenses");
    if (!res.ok) return;
    const data = await res.json();
    setExpenses(data.expenses ?? []);
    setClosings(data.closings ?? []);
    if (data.todayCashSummary) {
      setClosingDate(data.todayCashSummary.closingDate);
      setCashSales(String(data.todayCashSummary.cashSales ?? 0));
      setCashExpenses(String(data.todayCashSummary.cashExpenses ?? 0));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingExpense(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          category,
          amount: Number(amount),
          paymentMode,
          notes: notes.trim() || null,
        }),
      });
      if (res.ok) {
        setTitle("");
        setAmount("");
        setNotes("");
        await load();
      }
    } finally {
      setSavingExpense(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm("Delete this expense record?")) return;
    await fetch(`/api/expenses?id=${id}`, { method: "DELETE" });
    load();
  };

  const expectedCash =
    Math.round(
      ((Number(openingCash) || 0) +
        (Number(cashSales) || 0) -
        (Number(cashExpenses) || 0)) *
        100
    ) / 100;
  const variance =
    Math.round(((Number(actualCash) || 0) - expectedCash) * 100) / 100;

  const handleSaveClosing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingClosing(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "closing",
          closingDate,
          openingCash: Number(openingCash) || 0,
          cashSales: Number(cashSales) || 0,
          cashExpenses: Number(cashExpenses) || 0,
          actualCash: Number(actualCash) || 0,
          notes: closingNotes.trim() || null,
        }),
      });
      if (res.ok) {
        setClosingNotes("");
        await load();
      }
    } finally {
      setSavingClosing(false);
    }
  };

  const filteredExpenses = expenses.filter(
    (ex) => catFilter === "ALL" || ex.category === catFilter
  );
  const totalFilteredExpenses = filteredExpenses.reduce(
    (sum, ex) => sum + ex.amount,
    0
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Expenses &amp; Day-End Cash Closing
          </h1>
          <p className="text-xs text-slate-500">
            Track shop expenses (reflected in Net Profit) and reconcile daily cash drawer
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={tab === "expenses" ? "primary" : "outline"}
            onClick={() => setTab("expenses")}
          >
            <Wallet className="w-4 h-4" />
            <span>Shop Expenses</span>
          </Button>
          <Button
            variant={tab === "closing" ? "primary" : "outline"}
            onClick={() => setTab("closing")}
          >
            <Banknote className="w-4 h-4" />
            <span>Day-End Cash Closing</span>
          </Button>
        </div>
      </div>

      {tab === "expenses" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4 h-fit">
            <CardHeader>
              <CardTitle>Record Expense</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddExpense} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Title *
                  </label>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Auto rickshaw freight"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Category
                    </label>
                    <Select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Payment Mode
                    </label>
                    <Select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value)}
                    >
                      <option value="CASH">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="BANK">Bank</option>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Amount (₹) *
                  </label>
                  <Input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Notes
                  </label>
                  <Input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={savingExpense}
                  className="w-full"
                >
                  <Plus className="w-4 h-4" />
                  <span>{savingExpense ? "Saving..." : "Add Expense"}</span>
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>
                Expense Register ({formatINR(totalFilteredExpenses)})
              </CardTitle>
              <div className="flex flex-wrap gap-1.5">
                {["ALL", ...EXPENSE_CATEGORIES].map((cat) => (
                  <Button
                    key={cat}
                    size="sm"
                    variant={catFilter === cat ? "primary" : "outline"}
                    onClick={() => setCatFilter(cat)}
                  >
                    {cat}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredExpenses.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="text-center text-slate-400 py-8"
                      >
                        No expenses recorded.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredExpenses.map((ex) => (
                      <TableRow key={ex.id}>
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                          {new Date(ex.expenseDate).toLocaleDateString("en-IN")}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-900">
                            {ex.title}
                          </div>
                          {ex.notes && (
                            <div className="text-[11px] text-slate-400">
                              {ex.notes}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <Badge variant="info">{ex.category}</Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {ex.paymentMode}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-rose-700">
                          {formatINR(ex.amount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteExpense(ex.id)}
                          >
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-accent-500" />
                <span>Reconcile Cash Drawer</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveClosing} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Closing Date
                    </label>
                    <Input
                      type="date"
                      value={closingDate}
                      onChange={(e) => setClosingDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Opening Cash (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      value={openingCash}
                      onChange={(e) => setOpeningCash(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Cash Sales Today (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      value={cashSales}
                      onChange={(e) => setCashSales(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Cash Expenses (₹)
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      value={cashExpenses}
                      onChange={(e) => setCashExpenses(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Actual Cash Counted (₹) *
                  </label>
                  <Input
                    required
                    type="number"
                    step="0.01"
                    value={actualCash}
                    onChange={(e) => setActualCash(e.target.value)}
                  />
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Expected Cash:</span>
                    <strong>{formatINR(expectedCash)}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Variance:</span>
                    <Badge
                      variant={
                        Math.abs(variance) < 0.01
                          ? "success"
                          : variance > 0
                          ? "info"
                          : "danger"
                      }
                    >
                      {variance >= 0 ? "+" : ""}
                      {formatINR(variance)}
                    </Badge>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Notes
                  </label>
                  <Input
                    value={closingNotes}
                    onChange={(e) => setClosingNotes(e.target.value)}
                    placeholder="Optional variance reason"
                  />
                </div>
                <Button
                  type="submit"
                  variant="accent"
                  disabled={savingClosing}
                  className="w-full"
                >
                  {savingClosing ? "Saving..." : "Save Day-End Closing"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Recent Day-End Closings</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Expected</TableHead>
                    <TableHead className="text-right">Actual</TableHead>
                    <TableHead className="text-right">Variance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {closings.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="text-center text-slate-400 py-8"
                      >
                        No day closings saved yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    closings.map((cl) => (
                      <TableRow key={cl.id}>
                        <TableCell>
                          <div className="font-semibold">{cl.closingDate}</div>
                          {cl.notes && (
                            <div className="text-[11px] text-slate-400">
                              {cl.notes}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatINR(cl.expectedCash)}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatINR(cl.actualCash)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={
                              Math.abs(cl.variance) < 0.01
                                ? "success"
                                : cl.variance > 0
                                ? "info"
                                : "danger"
                            }
                          >
                            {cl.variance >= 0 ? "+" : ""}
                            {formatINR(cl.variance)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
