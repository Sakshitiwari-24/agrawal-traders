import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";

export default async function RootPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }
  if (session.user.role === "ADMIN" || session.user.role === "CASHIER") {
    redirect("/admin");
  }
  redirect("/customer");
}
