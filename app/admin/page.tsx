import type { Metadata } from "next";
import { AdminClient } from "@/components/admin/AdminClient";
import {
  getAttributes,
  getBrands,
  getCategories,
  getProducts,
  getShopSettings,
  getUnits,
} from "@/lib/data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { BulkEnquiry, Enquiry } from "@/types/database";

export const metadata: Metadata = {
  title: "Admin Panel",
};

export default async function AdminPage() {
  const [products, categories, brands, attributes, units, settings] =
    await Promise.all([
      getProducts(),
      getCategories(),
      getBrands(),
      getAttributes(),
      getUnits(),
      getShopSettings(),
    ]);

  let enquiries: Enquiry[] = [];
  let bulkEnquiries: BulkEnquiry[] = [];
  const configured = isSupabaseConfigured();

  if (configured) {
    try {
      const supabase = await createClient();
      const [enqRes, bulkRes] = await Promise.all([
        supabase.from("enquiries").select("*").order("created_at", { ascending: false }).limit(50),
        supabase.from("bulk_enquiries").select("*").order("created_at", { ascending: false }).limit(50),
      ]);
      enquiries = (enqRes.data as Enquiry[]) ?? [];
      bulkEnquiries = (bulkRes.data as BulkEnquiry[]) ?? [];
    } catch {
      // Ignore in demo
    }
  }

  return (
    <AdminClient
      initialProducts={products}
      initialCategories={categories}
      initialBrands={brands}
      initialAttributes={attributes}
      initialUnits={units}
      initialEnquiries={enquiries}
      initialBulkEnquiries={bulkEnquiries}
      initialSettings={settings}
      isDemoMode={!configured}
    />
  );
}
