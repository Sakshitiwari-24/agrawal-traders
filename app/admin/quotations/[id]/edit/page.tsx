"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  QuotationForm,
  type InitialQuotationData,
} from "@/components/admin/QuotationForm";
import { Button, Card, CardContent } from "@/components/ui/primitives";

export default function EditQuotationPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const [data, setData] = useState<InitialQuotationData | null>(null);
  const [blockedMsg, setBlockedMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/quotations/${id}`)
      .then((r) => r.json())
      .then((res) => {
        if (!res.quotation) {
          setBlockedMsg("Quotation not found.");
        } else if (
          res.quotation.status !== "DRAFT" ||
          res.quotation.isSuperseded
        ) {
          setBlockedMsg(
            "Only non-superseded DRAFT quotations can be edited. Use Revise on the quotation page to create a new revision."
          );
        } else {
          setData(res.quotation);
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading draft quotation...
      </div>
    );
  }

  if (blockedMsg || !data) {
    return (
      <Card className="max-w-lg mx-auto mt-8">
        <CardContent className="p-6 text-center space-y-4">
          <p className="text-sm font-semibold text-rose-700">
            {blockedMsg || "Unable to edit quotation."}
          </p>
          <Link href={`/admin/quotations/${id}`}>
            <Button>Back to Quotation</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return <QuotationForm initialData={data} />;
}
