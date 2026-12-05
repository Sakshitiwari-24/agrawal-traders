"use client";

import React, { useState } from "react";
import { Building2, FileUp, Send } from "lucide-react";

export default function BulkEnquiryPage() {
  const [name, setName] = useState("");
  const [firmName, setFirmName] = useState("");
  const [phone, setPhone] = useState("");
  const [projectType, setProjectType] = useState("Residential Building");
  const [location, setLocation] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [requiredItems, setRequiredItems] = useState("");
  const [boqFileName, setBoqFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/bulk-enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          firm_name: firmName,
          phone,
          project_type: projectType,
          location,
          expected_date: expectedDate,
          required_items: requiredItems,
          boq_file_name: boqFileName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "Submission failed." });
      } else {
        setFeedback({
          type: "ok",
          text: "Bulk / BOQ enquiry submitted! Our trade desk will call you with project rates.",
        });
        setName("");
        setFirmName("");
        setPhone("");
        setLocation("");
        setRequiredItems("");
        setBoqFileName("");
      }
    } catch {
      setFeedback({ type: "err", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="mb-8 space-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-600 bg-accent-50 px-3 py-1 rounded-full">
          <Building2 className="w-3.5 h-3.5" />
          Contractor &amp; Builder Desk
        </span>
        <h1 className="font-heading text-3xl font-bold text-slate-900">
          Bulk &amp; Project BOQ Enquiry
        </h1>
        <p className="text-slate-600 text-sm">
          Share your project material list or BOQ for trade pricing and scheduled site delivery.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Your Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Firm / Contractor Name
            </label>
            <input
              type="text"
              value={firmName}
              onChange={(e) => setFirmName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Phone / WhatsApp *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Project Type *
            </label>
            <select
              value={projectType}
              onChange={(e) => setProjectType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option>Residential Building</option>
              <option>Commercial Complex</option>
              <option>Renovation / Interior</option>
              <option>Plumbing / Sanitary Contract</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Expected Delivery Date
            </label>
            <input
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Site Location / City *
          </label>
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Sector 14, Main Road"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Required Items &amp; Quantities *
          </label>
          <textarea
            rows={4}
            required
            value={requiredItems}
            onChange={(e) => setRequiredItems(e.target.value)}
            placeholder="List pipes, tiles, commodes, taps, tanks, etc. with quantities..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Attach BOQ File (PDF / Excel / Image — Optional)
          </label>
          <label className="flex items-center gap-3 border border-dashed border-slate-300 rounded-xl p-4 cursor-pointer hover:bg-slate-50">
            <FileUp className="w-5 h-5 text-primary-800" />
            <span className="text-sm text-slate-600">
              {boqFileName ? `Selected: ${boqFileName}` : "Click to attach BOQ file"}
            </span>
            <input
              type="file"
              accept=".pdf,.xlsx,.xls,.csv,.jpg,.png"
              className="hidden"
              onChange={(e) => setBoqFileName(e.target.files?.[0]?.name ?? "")}
            />
          </label>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-lg text-sm font-medium ${
              feedback.type === "ok"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 bg-accent-500 hover:bg-accent-600 text-white font-semibold px-6 py-3 rounded-xl disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          <span>{loading ? "Submitting..." : "Submit Bulk Enquiry"}</span>
        </button>
      </form>
    </div>
  );
}
