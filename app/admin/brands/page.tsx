"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/primitives";

interface BrandRow {
  id: string;
  name: string;
  slug: string;
  _count?: { products: number };
}

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BrandRow | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<BrandRow | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/meta");
      if (res.ok) {
        const data = await res.json();
        setBrands(data.brands ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setName("");
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (b: BrandRow) => {
    setEditing(b);
    setName(b.name);
    setFormError("");
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const res = await fetch("/api/meta", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "brand",
          ...(editing ? { id: editing.id } : {}),
          name,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Failed to save brand");
        return;
      }
      setDialogOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError("");
    const res = await fetch(
      `/api/meta?type=brand&id=${encodeURIComponent(deleteTarget.id)}`,
      { method: "DELETE" }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setDeleteError(data.error || "Cannot delete brand");
      return;
    }
    setDeleteTarget(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/products">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              <span>Products</span>
            </Button>
          </Link>
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900">
              Brands Management
            </h1>
            <p className="text-xs text-slate-500">
              Add, rename, and manage authorized hardware &amp; sanitaryware brands
            </p>
          </div>
        </div>
        <Button onClick={openAdd}>
          <Plus className="w-4 h-4" />
          <span>Add Brand</span>
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading brands...
            </div>
          ) : brands.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No brands found.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Brand</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Products</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {brands.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-accent-50 text-accent-600 flex items-center justify-center shrink-0">
                          <Tag className="w-4 h-4" />
                        </div>
                        <span className="font-semibold text-slate-900">
                          {b.name}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs font-mono text-slate-500">
                      {b.slug}
                    </TableCell>
                    <TableCell>
                      <Badge variant="info">
                        {b._count?.products ?? 0} products
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEdit(b)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(b);
                        }}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? `Edit Brand — ${editing.name}` : "Add Brand"}
      >
        <form onSubmit={handleSave} className="space-y-3">
          {formError && (
            <div className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">
              Brand Name *
            </label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jaquar"
            />
          </div>
          <Button type="submit" disabled={saving} className="w-full">
            {saving ? "Saving..." : editing ? "Update Brand" : "Save Brand"}
          </Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Brand"
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            {deleteError && (
              <div className="rounded-md bg-rose-50 border border-rose-200 px-3 py-2 text-rose-700 font-semibold">
                {deleteError}
              </div>
            )}
            <p className="text-slate-700">
              Delete brand <strong>{deleteTarget.name}</strong>? Brands linked to
              existing products cannot be removed until products are updated.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={confirmDelete}>
                Delete
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
