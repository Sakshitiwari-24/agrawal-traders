"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ClipboardList, ClipboardPlus, Package } from "lucide-react";
import {
  type CustomerProduct,
  readEnquiryBasket,
  saveEnquiryBasket,
} from "@/components/customer/CustomerCatalogue";
import { useToast } from "@/components/providers/AppProviders";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
} from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

export default function CustomerProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = params?.id ?? "";
  const { toast } = useToast();
  const [product, setProduct] = useState<CustomerProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState("1");

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    fetch(`/api/products/${productId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setProduct(data?.product ?? null))
      .finally(() => setLoading(false));
  }, [productId]);

  const handleAdd = () => {
    if (!product) return;
    const addQty = Math.max(1, Number(qty) || 1);
    const current = readEnquiryBasket();
    const existing = current.find((i) => i.productId === product.id);
    const next = existing
      ? current.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: i.quantity + addQty }
            : i
        )
      : [
          ...current,
          {
            productId: product.id,
            productName: product.name,
            unit: product.unit,
            unitPrice: product.sellingPrice,
            quantity: addQty,
            imageUrl: product.imageUrl,
          },
        ];
    saveEnquiryBasket(next);
    toast(
      `Added ${addQty} ${product.unit} of "${product.name}" to enquiry list`,
      "success"
    );
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <Link href="/customer">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Catalogue</span>
          </Button>
        </Link>
        <Link href="/customer/enquiries">
          <Button variant="outline" size="sm">
            <ClipboardList className="w-4 h-4" />
            <span>View Enquiry List</span>
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">
          Loading product details...
        </div>
      ) : !product ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-rose-600">
            Product not found.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="aspect-square rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden">
              {product.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Package className="w-16 h-16 text-slate-300" />
              )}
            </div>

            <div className="flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">{product.category?.name}</Badge>
                  {product.brand && (
                    <Badge variant="default">{product.brand.name}</Badge>
                  )}
                  <Badge variant={product.inStock ? "success" : "danger"}>
                    {product.inStock ? "In stock" : "Out of stock"}
                  </Badge>
                </div>

                <h1 className="font-heading text-2xl font-bold text-slate-900">
                  {product.name}
                </h1>
                <p className="text-xs font-mono text-slate-400">
                  SKU: {product.sku} • Unit: {product.unit}
                </p>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Selling Price</div>
                  <div className="font-heading text-2xl font-bold text-primary-900">
                    {formatINR(product.sellingPrice)}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      / {product.unit} (+{product.gstPercent}% GST)
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-700">
                    Description &amp; Specifications
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {product.description ||
                      `Genuine ${
                        product.brand?.name ?? ""
                      } product supplied by Agrawal Traders. Contact our counter for bulk contractor pricing.`}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-end gap-3">
                <div className="w-28">
                  <label className="block text-xs font-semibold mb-1">
                    Quantity ({product.unit})
                  </label>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                  />
                </div>
                <Button
                  variant="accent"
                  className="flex-1 py-2.5"
                  onClick={handleAdd}
                >
                  <ClipboardPlus className="w-4 h-4" />
                  <span>Add to enquiry list</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
