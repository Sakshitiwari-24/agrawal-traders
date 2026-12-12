import { redirect } from "next/navigation";

export default function BrandsRedirectPage() {
  redirect("/admin/inventory?tab=brands");
}
