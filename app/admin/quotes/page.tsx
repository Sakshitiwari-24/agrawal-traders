import { redirect } from "next/navigation";

export default function LegacyQuotesRedirectPage() {
  redirect("/admin/quotations");
}
