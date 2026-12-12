import { redirect } from "next/navigation";

export default function CategoriesRedirectPage() {
  redirect("/admin/inventory?tab=categories");
}
