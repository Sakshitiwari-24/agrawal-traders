import Link from "next/link";
import { ArrowLeft, Wrench } from "lucide-react";

export default function NotFound() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-20 text-center">
      <div className="w-16 h-16 rounded-2xl bg-primary-50 text-primary-800 flex items-center justify-center mx-auto mb-6">
        <Wrench className="w-8 h-8" />
      </div>
      <h1 className="font-heading text-3xl sm:text-4xl font-bold text-slate-900 mb-3">
        404 — Page Not Found
      </h1>
      <p className="text-slate-600 mb-8">
        The product or page you are looking for might have been moved or is no
        longer available.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 bg-primary-800 hover:bg-primary-900 text-white font-semibold px-5 py-2.5 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
        <Link
          href="/catalogue"
          className="inline-flex items-center gap-2 bg-accent-500 hover:bg-accent-600 text-white font-semibold px-5 py-2.5 rounded-lg transition-colors"
        >
          Browse Catalogue
        </Link>
      </div>
    </div>
  );
}
