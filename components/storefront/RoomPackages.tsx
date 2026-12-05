import Link from "next/link";
import { ArrowRight, Bath, Droplets, Hammer } from "lucide-react";

const PACKAGES = [
  {
    title: "Complete Bathroom Renovation Combo",
    subtitle: "Commode + Basin + Single Lever Mixer + Overhead Shower + Accessories",
    tag: "Save up to 18%",
    href: "/catalogue?category=sanitary",
    icon: Bath,
    gradient: "from-primary-800 to-primary-900",
  },
  {
    title: "Plumber Rough-In Pipe & Fitting Kit",
    subtitle: "Astral CPVC + Finolex SWR Pipes, Brass Elbows, Solvent & Valves",
    tag: "Contractor Favorite",
    href: "/catalogue?category=pipes-fittings",
    icon: Droplets,
    gradient: "from-slate-800 to-slate-900",
  },
  {
    title: "Builder Site Hardware & Power Pack",
    subtitle: "Bosch Drills, Fasteners, Havells FR Wires, Locks & Waterproofing",
    tag: "Bulk GST Billing",
    href: "/catalogue?category=hardware",
    icon: Hammer,
    gradient: "from-accent-600 to-accent-700",
  },
];

export function RoomPackages() {
  return (
    <section className="max-w-7xl mx-auto px-4">
      <div className="mb-6">
        <h2 className="font-heading text-2xl sm:text-3xl font-bold text-slate-900">
          Curated Project Bundles
        </h2>
        <p className="text-sm text-slate-600">
          Ready-to-quote combinations for faster site procurement
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {PACKAGES.map((pkg) => (
          <Link
            key={pkg.title}
            href={pkg.href}
            className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${pkg.gradient} text-white p-6 shadow-md hover:shadow-xl transition-all hover:-translate-y-1 flex flex-col justify-between min-h-[210px]`}
          >
            <div
              aria-hidden="true"
              className="absolute -right-6 -bottom-6 w-32 h-32 rounded-full bg-white/10 group-hover:scale-125 transition-transform duration-500"
            />
            <div className="space-y-3 relative z-10">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm">
                  <pkg.icon className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-semibold bg-white/20 backdrop-blur-sm px-2.5 py-1 rounded-full">
                  {pkg.tag}
                </span>
              </div>
              <h3 className="font-heading text-lg font-bold leading-snug">
                {pkg.title}
              </h3>
              <p className="text-xs text-white/80 leading-relaxed">
                {pkg.subtitle}
              </p>
            </div>

            <span className="relative z-10 inline-flex items-center gap-1.5 text-xs font-semibold mt-4 group-hover:gap-2.5 transition-all">
              <span>Explore Bundle</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
