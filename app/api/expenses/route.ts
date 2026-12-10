import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { serializeDecimals, toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const [expenses, closings, todayCashSalesAgg, todayCashExpensesAgg] =
    await Promise.all([
      prisma.expense.findMany({ orderBy: { expenseDate: "desc" }, take: 200 }),
      prisma.dayClosing.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
      prisma.sale.aggregate({
        where: {
          status: { not: "VOID" },
          paymentMode: "CASH",
          createdAt: { gte: todayStart },
        },
        _sum: { paidAmount: true },
      }),
      prisma.expense.aggregate({
        where: {
          paymentMode: "CASH",
          expenseDate: { gte: todayStart },
        },
        _sum: { amount: true },
      }),
    ]);

  const cashSales =
    Math.round(toNum(todayCashSalesAgg._sum.paidAmount) * 100) / 100;
  const cashExpenses =
    Math.round(toNum(todayCashExpensesAgg._sum.amount) * 100) / 100;

  return NextResponse.json({
    expenses: serializeDecimals(expenses),
    closings: serializeDecimals(closings),
    todayCashSummary: {
      closingDate: new Date().toISOString().slice(0, 10),
      cashSales,
      cashExpenses,
    },
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));

  if (body.kind === "closing") {
    const openingCash = Number(body.openingCash) || 0;
    const cashSales = Number(body.cashSales) || 0;
    const cashExpenses = Number(body.cashExpenses) || 0;
    const actualCash = Number(body.actualCash) || 0;
    const expectedCash =
      Math.round((openingCash + cashSales - cashExpenses) * 100) / 100;
    const variance = Math.round((actualCash - expectedCash) * 100) / 100;

    const closing = await prisma.dayClosing.create({
      data: {
        closingDate:
          typeof body.closingDate === "string" && body.closingDate
            ? body.closingDate
            : new Date().toISOString().slice(0, 10),
        openingCash,
        cashSales,
        cashExpenses,
        expectedCash,
        actualCash,
        variance,
        notes: body.notes || null,
        userId: session.user.id,
      },
    });
    return NextResponse.json({ closing: serializeDecimals(closing) }, { status: 201 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const amount = Number(body.amount) || 0;
  if (!title || amount <= 0) {
    return NextResponse.json(
      { error: "Title and positive amount are required" },
      { status: 400 }
    );
  }

  const expense = await prisma.expense.create({
    data: {
      title,
      category: body.category || "Misc",
      amount,
      paymentMode: body.paymentMode || "CASH",
      notes: body.notes || null,
      expenseDate: body.expenseDate
        ? new Date(body.expenseDate)
        : new Date(),
      userId: session.user.id,
    },
  });

  await logAudit({
    userId: session.user.id,
    userName: session.user.name,
    action: "EXPENSE_ADD",
    entity: "Expense",
    entityId: expense.id,
    details: `${expense.title} (${expense.category}) - ₹${expense.amount} [${expense.paymentMode}]`,
  });

  return NextResponse.json({ expense }, { status: 201 });
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  await prisma.expense.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
