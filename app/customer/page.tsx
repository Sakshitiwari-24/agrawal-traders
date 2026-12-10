import { getServerSession } from "next-auth";
import Link from "next/link";
import { Award, ClipboardList, IndianRupee, Receipt } from "lucide-react";
import { CustomerCatalogue } from "@/components/customer/CustomerCatalogue";
import { Card, CardContent } from "@/components/ui/primitives";
import { authOptions } from "@/lib/auth";
import { toNum } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CustomerDashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id ?? "";
  const email = session?.user?.email ?? "";

  const customer = await (email
    ? prisma.customer.findFirst({
        where: userId ? { OR: [{ userId }, { email }] } : { email },
        include: {
          rewardAccount: true,
          purchaseReceipts: {
            where: { status: { in: ["APPROVED", "REJECTED"] } },
            orderBy: { reviewedAt: "desc" },
            take: 1,
          },
        },
      })
    : userId
    ? prisma.customer.findFirst({
        where: { userId },
        include: {
          rewardAccount: true,
          purchaseReceipts: {
            where: { status: { in: ["APPROVED", "REJECTED"] } },
            orderBy: { reviewedAt: "desc" },
            take: 1,
          },
        },
      })
    : Promise.resolve(null));

  const [invoiceCount, quoteCount] = await Promise.all([
    email ? prisma.sale.count({ where: { customer: { email } } }) : 0,
    prisma.quoteRequest.count({ where: { userId } }),
  ]);

  const isRegular = customer?.category === "REGULAR";
  const latestReviewed = isRegular ? customer.purchaseReceipts[0] ?? null : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-slate-900">
          Welcome, {session?.user?.name ?? "Customer"}
        </h1>
        <p className="text-xs text-slate-500">
          Browse available products, send material enquiries, and track your bills.
        </p>
      </div>

      <div
        className={`grid grid-cols-1 ${
          isRegular ? "sm:grid-cols-4" : "sm:grid-cols-3"
        } gap-4`}
      >
        {isRegular && (
          <Link href="/customer/rewards" className="block">
            <Card className="hover:border-emerald-400 transition-colors border-emerald-200 bg-emerald-50/40">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-600">My Reward Points</p>
                  <p className="font-heading text-xl font-bold text-emerald-700 mt-1">
                    {customer.rewardAccount?.pointsBalance ?? 0} pts
                  </p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Award className="w-4 h-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        )}
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Pending Udhaar Balance</p>
              <p className="font-heading text-xl font-bold text-red-600 mt-1">
                {formatINR(toNum(customer?.udhaarBalance))}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </CardContent>
        </Card>

        <Link href="/customer/orders" className="block">
          <Card className="hover:border-primary-400 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">My Bills &amp; Invoices</p>
                <p className="font-heading text-xl font-bold text-primary-900 mt-1">
                  {invoiceCount}
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-primary-50 text-primary-800 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/customer/enquiries" className="block">
          <Card className="hover:border-accent-400 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Submitted Enquiries</p>
                <p className="font-heading text-xl font-bold text-slate-900 mt-1">
                  {quoteCount}
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center">
                <ClipboardList className="w-4 h-4" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {latestReviewed && (
        <Link href="/customer/rewards" className="block">
          <div
            className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-2 ${
              latestReviewed.status === "APPROVED"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            <span>
              <strong>Receipt #{latestReviewed.billNumber}</strong>:{" "}
              {latestReviewed.status === "APPROVED"
                ? `Approved (+${latestReviewed.pointsAwarded ?? 0} points credited)`
                : `Rejected (${latestReviewed.rejectionReason || "Contact store"})`}
            </span>
            <span className="font-semibold underline shrink-0">View Rewards →</span>
          </div>
        </Link>
      )}

      <CustomerCatalogue />
    </div>
  );
}
