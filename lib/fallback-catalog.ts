import type {
  Attribute,
  Brand,
  BrandCategory,
  Category,
  Product,
  Unit,
} from "@/types/database";

const now = "2026-01-01T00:00:00.000Z";

export const FALLBACK_UNITS: Unit[] = [
  { id: "u-piece", name: "Piece", short_label: "pc", slug: "piece" },
  { id: "u-metre", name: "Metre", short_label: "m", slug: "metre" },
  { id: "u-3m", name: "Length (3 m)", short_label: "3m length", slug: "length-3m" },
  { id: "u-6m", name: "Length (6 m)", short_label: "6m length", slug: "length-6m" },
  { id: "u-box", name: "Box", short_label: "box", slug: "box" },
  { id: "u-sqft", name: "Sq. Ft.", short_label: "sq.ft", slug: "sq-ft" },
  { id: "u-kg", name: "Kilogram", short_label: "kg", slug: "kg" },
  { id: "u-litre", name: "Litre", short_label: "L", slug: "litre" },
  { id: "u-set", name: "Set", short_label: "set", slug: "set" },
];

const unitBySlug = Object.fromEntries(FALLBACK_UNITS.map((u) => [u.slug, u]));

export const FALLBACK_CATEGORIES: Category[] = [
  // 6 Main Categories
  { id: "cat-pipes", name: "Pipes & Fittings", name_hi: "पाइप और फिटिंग्स", slug: "pipes-fittings", parent_id: null, image_url: "/images/cat-pipes.jpg", description: "PVC, UPVC, CPVC, GI, HDPE pipes and plumbing fittings.", sort_order: 1, created_at: now },
  { id: "cat-tiles", name: "Tiles", name_hi: "टाइल्स", slug: "tiles", parent_id: null, image_url: "/images/cat-tiles.jpg", description: "Floor, wall, parking, vitrified, ceramic tiles & adhesives.", sort_order: 2, created_at: now },
  { id: "cat-sanitary", name: "Sanitaryware", name_hi: "सैनिटरीवेयर", slug: "sanitaryware", parent_id: null, image_url: "/images/cat-sanitaryware.jpg", description: "Wash basins, water closets, flush tanks and urinals.", sort_order: 3, created_at: now },
  { id: "cat-bath", name: "Bathroom Fittings", name_hi: "बाथरूम फिटिंग्स", slug: "bathroom-fittings", parent_id: null, image_url: "/images/cat-taps.jpg", description: "Taps, showers, bath accessories, health faucets & kitchen sinks.", sort_order: 4, created_at: now },
  { id: "cat-tanks", name: "Water Tanks & Storage", name_hi: "पानी की टंकी", slug: "water-tanks-storage", parent_id: null, image_url: "/images/cat-tanks.jpg", description: "Overhead and underground water storage tanks.", sort_order: 5, created_at: now },
  { id: "cat-hw", name: "General Hardware", name_hi: "जनरल हार्डवेयर", slug: "general-hardware", parent_id: null, image_url: "/images/cat-tools.jpg", description: "Tools, fasteners, locks, paints, electricals, pumps & building material.", sort_order: 6, created_at: now },

  // Sub-categories
  { id: "sub-pvc", name: "PVC / UPVC Pipes", name_hi: "PVC / UPVC पाइप", slug: "pvc-upvc-pipes", parent_id: "cat-pipes", image_url: "/images/cat-pipes.jpg", description: null, sort_order: 1, created_at: now },
  { id: "sub-cpvc", name: "CPVC Pipes", name_hi: "CPVC पाइप", slug: "cpvc-pipes", parent_id: "cat-pipes", image_url: "/images/cat-pipes.jpg", description: null, sort_order: 2, created_at: now },
  { id: "sub-gi", name: "GI & HDPE / Agriculture Pipes", name_hi: "GI और HDPE पाइप", slug: "gi-hdpe-pipes", parent_id: "cat-pipes", image_url: "/images/cat-pipes.jpg", description: null, sort_order: 3, created_at: now },
  { id: "sub-fit", name: "Pipe Fittings & Adhesives", name_hi: "पाइप फिटिंग्स", slug: "pipe-fittings", parent_id: "cat-pipes", image_url: "/images/cat-pipes.jpg", description: null, sort_order: 4, created_at: now },

  { id: "sub-t-floor", name: "Floor & Vitrified Tiles", name_hi: "फ्लोर टाइल्स", slug: "floor-vitrified-tiles", parent_id: "cat-tiles", image_url: "/images/cat-tiles.jpg", description: null, sort_order: 1, created_at: now },
  { id: "sub-t-wall", name: "Wall & Ceramic Tiles", name_hi: "वॉल टाइल्स", slug: "wall-ceramic-tiles", parent_id: "cat-tiles", image_url: "/images/cat-tiles.jpg", description: null, sort_order: 2, created_at: now },
  { id: "sub-t-park", name: "Parking & Outdoor Tiles", name_hi: "पार्किंग टाइल्स", slug: "parking-outdoor-tiles", parent_id: "cat-tiles", image_url: "/images/cat-tiles.jpg", description: null, sort_order: 3, created_at: now },
  { id: "sub-t-bath", name: "Bathroom & Kitchen Tiles", name_hi: "बाथरूम और किचन टाइल्स", slug: "bathroom-kitchen-tiles", parent_id: "cat-tiles", image_url: "/images/cat-tiles.jpg", description: null, sort_order: 4, created_at: now },
  { id: "sub-t-adh", name: "Tile Adhesive, Grout & Spacers", name_hi: "टाइल एडहेसिव", slug: "tile-adhesive-grout", parent_id: "cat-tiles", image_url: "/images/cat-tiles.jpg", description: null, sort_order: 5, created_at: now },

  { id: "sub-wb", name: "Wash Basins", name_hi: "वॉश बेसिन", slug: "wash-basins", parent_id: "cat-sanitary", image_url: "/images/cat-sanitaryware.jpg", description: null, sort_order: 1, created_at: now },
  { id: "sub-wc", name: "Water Closets (EWC / Indian)", name_hi: "कमोड", slug: "water-closets", parent_id: "cat-sanitary", image_url: "/images/cat-sanitaryware.jpg", description: null, sort_order: 2, created_at: now },
  { id: "sub-ft", name: "Flush Tanks & Urinals", name_hi: "फ्लश टैंक", slug: "flush-tanks-urinals", parent_id: "cat-sanitary", image_url: "/images/cat-sanitaryware.jpg", description: null, sort_order: 3, created_at: now },

  { id: "sub-taps", name: "Taps & Faucets", name_hi: "नल और फॉसेट", slug: "taps-faucets", parent_id: "cat-bath", image_url: "/images/cat-taps.jpg", description: null, sort_order: 1, created_at: now },
  { id: "sub-shw", name: "Showers & Health Faucets", name_hi: "शावर", slug: "showers-health-faucets", parent_id: "cat-bath", image_url: "/images/cat-taps.jpg", description: null, sort_order: 2, created_at: now },
  { id: "sub-acc", name: "Bath Accessories", name_hi: "बाथ एक्सेसरीज़", slug: "bath-accessories", parent_id: "cat-bath", image_url: "/images/cat-taps.jpg", description: null, sort_order: 3, created_at: now },
  { id: "sub-sink", name: "Kitchen Sinks", name_hi: "किचन सिंक", slug: "kitchen-sinks", parent_id: "cat-bath", image_url: "/images/cat-taps.jpg", description: null, sort_order: 4, created_at: now },

  { id: "sub-oh", name: "Overhead Water Tanks", name_hi: "ओवरहेड टंकी", slug: "overhead-tanks", parent_id: "cat-tanks", image_url: "/images/cat-tanks.jpg", description: null, sort_order: 1, created_at: now },
  { id: "sub-ug", name: "Underground Water Tanks", name_hi: "अंडरग्राउंड टंकी", slug: "underground-tanks", parent_id: "cat-tanks", image_url: "/images/cat-tanks.jpg", description: null, sort_order: 2, created_at: now },

  { id: "sub-tools", name: "Tools (Hand & Power)", name_hi: "टूल्स", slug: "tools", parent_id: "cat-hw", image_url: "/images/cat-tools.jpg", description: null, sort_order: 1, created_at: now },
  { id: "sub-fast", name: "Fasteners (Nuts, Bolts, Screws)", name_hi: "नट-बोल्ट", slug: "fasteners", parent_id: "cat-hw", image_url: "/images/cat-tools.jpg", description: null, sort_order: 2, created_at: now },
  { id: "sub-lock", name: "Locks & Handles", name_hi: "ताले और हैंडल", slug: "locks-handles", parent_id: "cat-hw", image_url: "/images/cat-tools.jpg", description: null, sort_order: 3, created_at: now },
  { id: "sub-paint", name: "Paints & Adhesives", name_hi: "पेंट", slug: "paints-adhesives", parent_id: "cat-hw", image_url: "/images/cat-tools.jpg", description: null, sort_order: 4, created_at: now },
  { id: "sub-elec", name: "Electricals", name_hi: "इलेक्ट्रिकल्स", slug: "electricals", parent_id: "cat-hw", image_url: "/images/cat-tools.jpg", description: null, sort_order: 5, created_at: now },
  { id: "sub-pump", name: "Pumps & Motors", name_hi: "वॉटर पंप", slug: "pumps", parent_id: "cat-hw", image_url: "/images/cat-tools.jpg", description: null, sort_order: 6, created_at: now },
  { id: "sub-bm", name: "Building Material", name_hi: "निर्माण सामग्री", slug: "building-material", parent_id: "cat-hw", image_url: "/images/cat-tools.jpg", description: null, sort_order: 7, created_at: now },
];

const catBySlug = Object.fromEntries(FALLBACK_CATEGORIES.map((c) => [c.slug, c]));

export const FALLBACK_BRANDS: Brand[] = [
  { id: "b-plasto", name: "Plasto", slug: "plasto", logo_url: null, description: "ISI-marked PVC pipes, fittings, and multi-layer water tanks.", is_featured: true, created_at: now },
  { id: "b-supreme", name: "Supreme", slug: "supreme", logo_url: null, description: "India's leading plastic piping systems and overhead storage tanks.", is_featured: true, created_at: now },
  { id: "b-astral", name: "Astral", slug: "astral", logo_url: null, description: "Lead-free CPVC, UPVC, and SWR plumbing systems.", is_featured: true, created_at: now },
  { id: "b-finolex", name: "Finolex", slug: "finolex", logo_url: null, description: "Durable PVC-U agricultural, plumbing, and SWR pipes.", is_featured: true, created_at: now },
  { id: "b-ashirvad", name: "Ashirvad", slug: "ashirvad", logo_url: null, description: "FlowGuard Plus CPVC & uPVC pipes and fittings.", is_featured: true, created_at: now },
  { id: "b-prince", name: "Prince", slug: "prince", logo_url: null, description: "Easyfit uPVC, Flowfit CPVC, and drainage pipe systems.", is_featured: true, created_at: now },
  { id: "b-kajaria", name: "Kajaria", slug: "kajaria", logo_url: null, description: "India's No. 1 vitrified floor and ceramic wall tiles.", is_featured: true, created_at: now },
  { id: "b-somany", name: "Somany", slug: "somany", logo_url: null, description: "Designer ceramic, glazed vitrified, and sanitaryware.", is_featured: true, created_at: now },
  { id: "b-johnson", name: "Johnson", slug: "johnson", logo_url: null, description: "H&R Johnson tiles, Endura industrial & bathroom tiles.", is_featured: true, created_at: now },
  { id: "b-orient", name: "Orient Bell", slug: "orient-bell", logo_url: null, description: "Quick-look floor, wall, and anti-skid parking tiles.", is_featured: true, created_at: now },
  { id: "b-nitco", name: "Nitco", slug: "nitco", logo_url: null, description: "Premium marble-finish vitrified and outdoor tiles.", is_featured: true, created_at: now },
  { id: "b-hindware", name: "Hindware", slug: "hindware", logo_url: null, description: "Ceramic wash basins, commodes, cisterns, and bath fittings.", is_featured: true, created_at: now },
  { id: "b-cera", name: "Cera", slug: "cera", logo_url: null, description: "Modern sanitaryware, faucets, and vitrified tiles.", is_featured: true, created_at: now },
  { id: "b-parryware", name: "Parryware", slug: "parryware", logo_url: null, description: "Trusted bathroom commodes, basins, and brass faucets.", is_featured: true, created_at: now },
  { id: "b-jaquar", name: "Jaquar", slug: "jaquar", logo_url: null, description: "Complete bathing solutions, mixers, showers, and basins.", is_featured: true, created_at: now },
  { id: "b-bosch", name: "Bosch", slug: "bosch", logo_url: null, description: "German-engineered power tools and drill accessories.", is_featured: true, created_at: now },
  { id: "b-taparia", name: "Taparia", slug: "taparia", logo_url: null, description: "Precision hand tools and chrome-vanadium wrench sets.", is_featured: false, created_at: now },
  { id: "b-ap", name: "Asian Paints", slug: "asian-paints", logo_url: null, description: "Interior & exterior paints, primers, and waterproofing.", is_featured: false, created_at: now },
  { id: "b-havells", name: "Havells", slug: "havells", logo_url: null, description: "FR copper wires, MCBs, modular switches, and geysers.", is_featured: false, created_at: now },
];

const brandBySlug = Object.fromEntries(FALLBACK_BRANDS.map((b) => [b.slug, b]));

export const FALLBACK_BRAND_CATEGORIES: BrandCategory[] = [
  { brand_id: "b-plasto", category_id: "cat-pipes" },
  { brand_id: "b-plasto", category_id: "cat-tanks" },
  { brand_id: "b-supreme", category_id: "cat-pipes" },
  { brand_id: "b-supreme", category_id: "cat-tanks" },
  { brand_id: "b-astral", category_id: "cat-pipes" },
  { brand_id: "b-astral", category_id: "cat-tiles" },
  { brand_id: "b-finolex", category_id: "cat-pipes" },
  { brand_id: "b-finolex", category_id: "cat-hw" },
  { brand_id: "b-ashirvad", category_id: "cat-pipes" },
  { brand_id: "b-prince", category_id: "cat-pipes" },
  { brand_id: "b-kajaria", category_id: "cat-tiles" },
  { brand_id: "b-somany", category_id: "cat-tiles" },
  { brand_id: "b-johnson", category_id: "cat-tiles" },
  { brand_id: "b-orient", category_id: "cat-tiles" },
  { brand_id: "b-nitco", category_id: "cat-tiles" },
  { brand_id: "b-hindware", category_id: "cat-sanitary" },
  { brand_id: "b-hindware", category_id: "cat-bath" },
  { brand_id: "b-cera", category_id: "cat-sanitary" },
  { brand_id: "b-cera", category_id: "cat-bath" },
  { brand_id: "b-cera", category_id: "cat-tiles" },
  { brand_id: "b-parryware", category_id: "cat-sanitary" },
  { brand_id: "b-parryware", category_id: "cat-bath" },
  { brand_id: "b-jaquar", category_id: "cat-bath" },
  { brand_id: "b-jaquar", category_id: "cat-sanitary" },
  { brand_id: "b-bosch", category_id: "cat-hw" },
  { brand_id: "b-taparia", category_id: "cat-hw" },
  { brand_id: "b-ap", category_id: "cat-hw" },
  { brand_id: "b-havells", category_id: "cat-hw" },
];

export const FALLBACK_ATTRIBUTES: Attribute[] = [
  { id: "a-pipe-mat", category_id: "sub-cpvc", name: "Material", slug: "material", input_type: "select", unit: null, is_filterable: true, sort_order: 1 },
  { id: "a-pipe-size", category_id: "sub-cpvc", name: "Size", slug: "size", input_type: "select", unit: null, is_filterable: true, sort_order: 2 },
  { id: "a-pipe-press", category_id: "sub-cpvc", name: "Pressure Class", slug: "pressure_class", input_type: "select", unit: null, is_filterable: true, sort_order: 3 },
  { id: "a-pvc-mat", category_id: "sub-pvc", name: "Material", slug: "material", input_type: "select", unit: null, is_filterable: true, sort_order: 1 },
  { id: "a-pvc-size", category_id: "sub-pvc", name: "Size", slug: "size", input_type: "select", unit: null, is_filterable: true, sort_order: 2 },
  { id: "a-tile-size", category_id: "sub-t-floor", name: "Size", slug: "size", input_type: "select", unit: "mm", is_filterable: true, sort_order: 1 },
  { id: "a-tile-fin", category_id: "sub-t-floor", name: "Finish", slug: "finish", input_type: "select", unit: null, is_filterable: true, sort_order: 2 },
  { id: "a-wc-type", category_id: "sub-wc", name: "Type", slug: "type", input_type: "select", unit: null, is_filterable: true, sort_order: 1 },
  { id: "a-wc-trap", category_id: "sub-wc", name: "Trap", slug: "trap", input_type: "select", unit: null, is_filterable: true, sort_order: 2 },
  { id: "a-tap-fin", category_id: "sub-taps", name: "Finish", slug: "finish", input_type: "select", unit: null, is_filterable: true, sort_order: 1 },
  { id: "a-tank-cap", category_id: "sub-oh", name: "Capacity", slug: "capacity", input_type: "select", unit: "Litres", is_filterable: true, sort_order: 1 },
  { id: "a-tank-lay", category_id: "sub-oh", name: "Layers", slug: "layers", input_type: "select", unit: null, is_filterable: true, sort_order: 2 },
];

type RawProductTuple = [
  string, // 0: name
  string, // 1: slug
  string, // 2: sku
  string, // 3: catSlug
  string, // 4: brandSlug
  string, // 5: unitSlug
  string, // 6: description
  number | null, // 7: mrp
  number | null, // 8: selling_price
  "show" | "ask" | "inherit", // 9: price_mode
  boolean, // 10: in_stock
  boolean, // 11: is_featured
  boolean, // 12: is_new
  boolean, // 13: is_bestseller
  number, // 14: popularity_score
  Record<string, string> // 15: specs
];

const RAW_PRODUCTS: RawProductTuple[] = [
  // PIPES & FITTINGS (14)
  ["Astral CPVC Pro Pipe 25mm (3m)", "astral-cpvc-25mm-3m", "AST-CP25", "cpvc-pipes", "astral", "length-3m", "SDR 11 lead-free CPVC hot & cold water plumbing pipe.", 420, 345, "show", true, true, false, true, 95, { Material: "CPVC", Size: "25mm (1\")", "Pressure Class": "SDR 11", Length: "3 m", Colour: "Cream" }],
  ["Astral CPVC Pro Pipe 20mm (3m)", "astral-cpvc-20mm-3m", "AST-CP20", "cpvc-pipes", "astral", "length-3m", "3/4 inch SDR 11 CPVC plumbing pipe for residential supply.", 310, 255, "show", true, false, false, true, 88, { Material: "CPVC", Size: "20mm (3/4\")", "Pressure Class": "SDR 11", Length: "3 m" }],
  ["Ashirvad FlowGuard Plus CPVC Pipe 25mm", "ashirvad-cpvc-25mm", "ASH-CP25", "cpvc-pipes", "ashirvad", "length-3m", "Lubrizol FlowGuard Plus CPVC pipe for high-temperature water lines.", 435, 360, "show", true, true, true, false, 82, { Material: "CPVC", Size: "25mm (1\")", "Pressure Class": "SCH 40", Length: "3 m" }],
  ["Finolex UPVC Plumbing Pipe 25mm SCH 40", "finolex-upvc-25mm-sch40", "FIN-UP25", "pvc-upvc-pipes", "finolex", "length-3m", "Schedule 40 lead-free uPVC cold water plumbing pipe.", 290, 235, "show", true, false, false, true, 85, { Material: "UPVC", Size: "25mm (1\")", "Pressure Class": "SCH 40", Length: "3 m" }],
  ["Finolex SWR Ringfit Drainage Pipe 110mm", "finolex-swr-110mm-3m", "FIN-SWR110", "pvc-upvc-pipes", "finolex", "length-3m", "Type B heavy-duty SWR soil & waste drainage pipe.", 1050, 890, "show", true, true, false, true, 90, { Material: "PVC", Size: "110mm (4\")", "Pressure Class": "4 kg", Length: "3 m" }],
  ["Supreme Aquakraft UPVC Pipe 32mm SCH 80", "supreme-upvc-32mm-sch80", "SUP-UP32", "pvc-upvc-pipes", "supreme", "length-3m", "High-pressure Schedule 80 uPVC pipe for borewell & main lines.", 540, 450, "show", true, false, false, false, 74, { Material: "UPVC", Size: "32mm", "Pressure Class": "SCH 80", Length: "3 m" }],
  ["Prince Easyfit UPVC Pipe 20mm (3m)", "prince-upvc-20mm", "PRN-UP20", "pvc-upvc-pipes", "prince", "length-3m", "UV-stabilized uPVC cold water pipe for concealed & open plumbing.", 240, 195, "show", true, false, true, false, 70, { Material: "UPVC", Size: "20mm (3/4\")", "Pressure Class": "SCH 40", Length: "3 m" }],
  ["Plasto Agri PVC Pipe 90mm 6kg/cm² (6m)", "plasto-agri-90mm-6m", "PLS-AG90", "gi-hdpe-pipes", "plasto", "length-6m", "6-meter agricultural irrigation PVC pipe 6 kg pressure class.", 1480, 1220, "show", true, false, false, false, 66, { Material: "PVC", Size: "90mm", "Pressure Class": "6 kg", Length: "6 m" }],
  ["Supreme HDPE Coil Pipe 32mm PN6", "supreme-hdpe-32mm", "SUP-HD32", "gi-hdpe-pipes", "supreme", "metre", "PE-80 black HDPE agriculture & water supply pipe.", 75, 62, "show", true, false, false, false, 60, { Material: "HDPE", Size: "32mm", "Pressure Class": "PN 6" }],
  ["GI Medium Class Pipe 25mm (6m)", "gi-medium-pipe-25mm", "GI-M25", "gi-hdpe-pipes", "finolex", "length-6m", "Hot-dip galvanized iron pipe for heavy-duty water lines.", 1950, 1680, "ask", true, false, false, false, 58, { Material: "GI", Size: "25mm (1\")", Length: "6 m" }],
  ["Astral CPVC Brass Elbow 90° (25x15mm)", "astral-brass-elbow-25x15", "AST-BE25", "pipe-fittings", "astral", "piece", "Leak-proof brass threaded transition elbow for tap points.", 175, 145, "show", true, false, false, true, 92, { Type: "Elbow", Size: "25x15mm", Material: "CPVC + Brass", Connection: "Threaded" }],
  ["Ashirvad CPVC Tee 25mm", "ashirvad-cpvc-tee-25mm", "ASH-T25", "pipe-fittings", "ashirvad", "piece", "Equal tee fitting for 25mm SDR 11 CPVC lines.", 58, 45, "show", true, false, false, false, 80, { Type: "Tee", Size: "25mm", Material: "CPVC", Connection: "Solvent Weld" }],
  ["Prince UPVC Ball Valve 25mm", "prince-ball-valve-25mm", "PRN-BV25", "pipe-fittings", "prince", "piece", "Quarter-turn compact uPVC ball valve.", 260, 210, "show", true, false, false, false, 75, { Type: "Ball Valve", Size: "25mm", Material: "UPVC" }],
  ["Astral CPVC Solvent Cement 118ml", "astral-cpvc-solvent-118ml", "AST-SOL118", "pipe-fittings", "astral", "piece", "Heavy-duty yellow CPVC pipe jointing solvent cement.", 285, 240, "show", true, false, false, true, 96, { Type: "Solvent Cement", Volume: "118 ml" }],

  // TILES (12)
  ["Kajaria Eternity 600x600mm Matt Vitrified Tile", "kajaria-600x600-matt", "KAJ-600M", "floor-vitrified-tiles", "kajaria", "box", "Double-charge matt stone finish vitrified floor tile (4 pcs / 15.5 sq.ft per box).", 1240, 990, "show", true, true, false, true, 94, { Size: "600x600", Finish: "Matt", "Pieces Per Box": "4", "Sq. Ft. Per Box": "15.5", Thickness: "9 mm" }],
  ["Somany Duragres 800x800mm Glossy Tile", "somany-800x800-glossy", "SOM-800G", "floor-vitrified-tiles", "somany", "box", "Large-format glazed vitrified marble-look floor tile (3 pcs / 20.66 sq.ft per box).", 1950, 1590, "show", true, true, true, false, 86, { Size: "800x800", Finish: "Glossy", "Pieces Per Box": "3", "Sq. Ft. Per Box": "20.66", Thickness: "9.5 mm" }],
  ["Nitco Onyx Marble 600x1200mm Vitrified Tile", "nitco-600x1200-onyx", "NIT-612O", "floor-vitrified-tiles", "nitco", "box", "Premium Italian-vein vitrified slab tile for living rooms (2 pcs / 15.5 sq.ft).", null, null, "ask", true, false, true, false, 79, { Size: "600x1200", Finish: "Glossy", "Pieces Per Box": "2", "Sq. Ft. Per Box": "15.5", Thickness: "10 mm" }],
  ["Orient Bell 300x600mm Satin Wall Tile", "orient-bell-300x600-satin", "OBL-306S", "wall-ceramic-tiles", "orient-bell", "box", "Easy-clean satin ceramic wall tile for interiors (5 pcs / 9.68 sq.ft).", 720, 580, "show", true, false, false, false, 72, { Size: "300x600", Finish: "Satin", "Pieces Per Box": "5", "Sq. Ft. Per Box": "9.68" }],
  ["Kajaria Ceramic Glossy Wall Tile 300x450mm", "kajaria-300x450-glossy", "KAJ-304G", "wall-ceramic-tiles", "kajaria", "box", "Bright white & grey digital ceramic wall tile (6 pcs / 9 sq.ft).", 620, 495, "show", true, false, false, true, 84, { Size: "300x450", Finish: "Glossy", "Pieces Per Box": "6", "Sq. Ft. Per Box": "9" }],
  ["Johnson Endura 300x300mm Heavy Parking Tile", "johnson-endura-parking-300", "JHN-PRK300", "parking-outdoor-tiles", "johnson", "box", "12mm thick high-load anti-skid outdoor driveway & parking tile (9 pcs / 8.7 sq.ft).", 790, 650, "show", true, true, false, true, 89, { Size: "300x300", Finish: "Matt", "Pieces Per Box": "9", "Sq. Ft. Per Box": "8.7", Thickness: "12 mm" }],
  ["Nitco Cobble Stone 400x400mm Outdoor Tile", "nitco-400x400-outdoor", "NIT-400O", "parking-outdoor-tiles", "nitco", "box", "Weather-resistant exterior patio & porch tile (6 pcs / 10.3 sq.ft).", 850, 690, "show", true, false, false, false, 68, { Size: "400x400", Finish: "Matt", "Sq. Ft. Per Box": "10.3" }],
  ["Cera Anti-Skid Bathroom Floor Tile 300x300mm", "cera-bathroom-300x300", "CER-BTH300", "bathroom-kitchen-tiles", "cera", "box", "High-grip matte anti-skid tile for wet bathroom floors (10 pcs / 9.7 sq.ft).", 600, 480, "show", true, false, false, true, 83, { Size: "300x300", Finish: "Matt", "Pieces Per Box": "10", "Sq. Ft. Per Box": "9.7" }],
  ["Somany Subway Kitchen Dado Tile 300x600mm", "somany-kitchen-300x600", "SOM-KIT306", "bathroom-kitchen-tiles", "somany", "box", "Stain-resistant glossy kitchen backsplash tile (5 pcs / 9.68 sq.ft).", 760, 620, "show", true, false, true, false, 77, { Size: "300x600", Finish: "Glossy", "Sq. Ft. Per Box": "9.68" }],
  ["Astral BondTite Tile Adhesive 20kg", "astral-tile-adhesive-20kg", "AST-TA20", "tile-adhesive-grout", "astral", "kg", "Polymer-modified grey cementitious adhesive for floor & wall tiles.", 560, 460, "show", true, false, false, true, 91, { Weight: "20 kg", Standard: "IS 15477" }],
  ["Johnson Epoxy Tile Grout 1kg Kit", "johnson-epoxy-grout-1kg", "JHN-EG1", "tile-adhesive-grout", "johnson", "kg", "Stain-proof waterproof 2-part epoxy grout for bathroom & kitchen joints.", 680, 550, "show", true, false, false, false, 76, { Weight: "1 kg", Type: "2-Part Epoxy" }],
  ["Tile Levelling Spacers 2mm (Pack of 100)", "tile-spacers-2mm-100", "TIL-SP2", "tile-adhesive-grout", "kajaria", "set", "Precision 2mm cross spacers for uniform vitrified tile joints.", 150, 110, "show", true, false, false, false, 65, { Size: "2 mm", Pack: "100 Pcs" }],

  // SANITARYWARE (10)
  ["Hindware Flora Wall Hung Wash Basin", "hindware-flora-wall-basin", "HND-WB01", "wash-basins", "hindware", "piece", "Compact 550x400mm glossy white vitreous china wall-mounted basin.", 3100, 2450, "show", true, true, false, true, 90, { Type: "Wall-Hung", Mounting: "Wall Mounted", Size: "550x400 mm", Colour: "White" }],
  ["Cera Crowne Counter-Top Ceramic Basin", "cera-crowne-counter-basin", "CER-CB02", "wash-basins", "cera", "piece", "Designer rectangular table-top wash basin for vanity counters.", 5200, 4100, "show", true, false, true, false, 82, { Type: "Counter-Top", Mounting: "Table Top", Size: "500x380 mm", Colour: "White" }],
  ["Jaquar Kubix Half Pedestal Wash Basin", "jaquar-kubix-pedestal-basin", "JAQ-PB03", "wash-basins", "jaquar", "piece", "Architectural square-edge basin with concealed plumbing half pedestal.", 6800, 5600, "show", true, true, false, false, 79, { Type: "Pedestal", Mounting: "Half Pedestal", Size: "560x440 mm", Colour: "White" }],
  ["Parryware Indus Full Pedestal Basin", "parryware-indus-pedestal", "PAR-PB04", "wash-basins", "parryware", "piece", "Classic full-pedestal ceramic wash basin with overflow hole.", 3800, 3050, "show", true, false, false, false, 71, { Type: "Pedestal", Mounting: "Full Pedestal", Colour: "White" }],
  ["Hindware Sleek One-Piece Rimless EWC", "hindware-sleek-rimless-ewc", "HND-WC01", "water-closets", "hindware", "piece", "S-Trap 220mm siphonic dual-flush rimless commode with soft-close seat.", 12400, 9800, "show", true, true, false, true, 93, { Type: "EWC", Trap: "S-Trap", Colour: "White" }],
  ["Cera Campbell Wall Hung EWC", "cera-campbell-wall-hung", "CER-WC02", "water-closets", "cera", "piece", "P-Trap space-saving wall-hung water closet with UF soft-close cover.", 9600, 7900, "show", true, false, false, false, 84, { Type: "EWC", Trap: "P-Trap", Colour: "White" }],
  ["Parryware Niagara Indian Orissa Pan 23\"", "parryware-orissa-pan-23", "PAR-IP23", "water-closets", "parryware", "piece", "Heavy-duty glossy white Indian squatting pan (580mm).", 2100, 1650, "show", true, false, false, true, 87, { Type: "Indian", Trap: "S-Trap", Colour: "White" }],
  ["Jaquar Laguna Concealed Flush Tank", "jaquar-concealed-flush-tank", "JAQ-FT01", "flush-tanks-urinals", "jaquar", "piece", "3/6L dual-flush concealed cistern body with chrome actuator plate.", 6500, 5200, "show", true, false, true, false, 75, { Type: "Concealed Cistern", Flush: "3/6L" }],
  ["Hindware Sleek Dual Flush Cistern 10L", "hindware-flush-cistern-10l", "HND-FT10", "flush-tanks-urinals", "hindware", "piece", "Wall-mounted ABS slim dual-flush tank for EWC & Indian pans.", 2200, 1750, "show", true, false, false, false, 73, { Capacity: "10L", Material: "ABS" }],
  ["Cera Flat Back Ceramic Urinal", "cera-flat-back-urinal", "CER-UR01", "flush-tanks-urinals", "cera", "piece", "Commercial & home white vitreous china wall urinal with spreader.", 2800, 2250, "show", true, false, false, false, 62, { Type: "Urinal", Colour: "White" }],

  // BATHROOM FITTINGS (10)
  ["Jaquar Florentine Single Lever Basin Mixer", "jaquar-florentine-mixer", "JAQ-FLR01", "taps-faucets", "jaquar", "piece", "Solid brass mirror-chrome single lever basin mixer with braided hoses.", 4250, 3450, "show", true, true, false, true, 94, { Finish: "Chrome", Type: "Basin Mixer", Size: "1/2 inch" }],
  ["Jaquar Continental Bib Cock Tap", "jaquar-continental-bib-cock", "JAQ-BIB02", "taps-faucets", "jaquar", "piece", "Classic chrome-plated brass bib cock with foam-flow aerator.", 1250, 990, "show", true, false, false, true, 88, { Finish: "Chrome", Type: "Bib Cock", Size: "1/2 inch" }],
  ["Cera Black Matt Pillar Cock Tap", "cera-black-pillar-cock", "CER-BLK01", "taps-faucets", "cera", "piece", "Modern matte black PVD finish wash basin pillar tap.", 2450, 1980, "show", true, false, true, false, 78, { Finish: "Black", Type: "Pillar Cock", Size: "1/2 inch" }],
  ["Parryware Swan Neck Sink Tap", "parryware-swan-neck-tap", "PAR-SWN01", "taps-faucets", "parryware", "piece", "360-degree swivel spout wall-mounted kitchen sink tap.", 1850, 1490, "show", true, false, false, false, 74, { Finish: "Chrome", Type: "Sink Tap" }],
  ["Jaquar Overhead Rain Shower 200mm", "jaquar-rain-shower-200", "JAQ-SHW01", "showers-health-faucets", "jaquar", "piece", "Ultra-slim SS 304 8-inch rain shower with anti-scale silicon nozzles.", 3300, 2650, "show", true, true, false, true, 86, { Finish: "Chrome", Size: "200mm", Type: "Overhead Shower" }],
  ["Hindware ABS Health Faucet Jet Spray", "hindware-health-faucet", "HND-HF01", "showers-health-faucets", "hindware", "set", "High-pressure chrome ABS jet spray gun with 1m SS flexible tube.", 850, 650, "show", true, false, false, true, 91, { Finish: "Chrome", Type: "Health Faucet" }],
  ["Cera 3-Mode Hand Shower with Hose", "cera-3mode-hand-shower", "CER-HS03", "showers-health-faucets", "cera", "set", "Rain, massage & mist 3-function hand shower with 1.5m tube.", 1450, 1150, "show", true, false, false, false, 70, { Finish: "Chrome", Type: "Hand Shower" }],
  ["Jaquar Continental 6-Pc Bath Accessory Set", "jaquar-6pc-accessory-set", "JAQ-ACC06", "bath-accessories", "jaquar", "set", "Towel rod, ring, soap dish, tumbler, robe hook & paper holder.", 5900, 4850, "show", true, false, false, false, 76, { Finish: "Chrome", Pieces: "6" }],
  ["SS 304 2-Tier Corner Glass Shelf", "ss304-corner-shelf", "CER-SHF02", "bath-accessories", "cera", "piece", "Rust-proof SS 304 & 8mm toughened glass bathroom corner caddy.", 1490, 1150, "show", true, false, false, false, 69, { Material: "SS 304" }],
  ["Cera Double Bowl SS 304 Kitchen Sink (37x18\")", "cera-double-bowl-sink", "CER-DB37", "kitchen-sinks", "cera", "piece", "Heavy-gauge glossy SS 304 double bowl kitchen sink with waste coupling.", 9500, 7800, "show", true, true, false, false, 81, { Size: "37x18 inch", Material: "SS 304" }],

  // WATER TANKS & STORAGE (6)
  ["Plasto Triple-Layer Overhead Tank 1000L", "plasto-3layer-1000l", "PLS-1000", "overhead-tanks", "plasto", "piece", "100% virgin food-grade UV-stabilized 3-layer white water tank.", 8200, 6800, "show", true, true, false, true, 95, { Capacity: "1000 Litres", Layers: "3 Layers", Colour: "White" }],
  ["Plasto 4-Layer Foam Insulated Tank 1000L", "plasto-4layer-1000l", "PLS-4L1000", "overhead-tanks", "plasto", "piece", "Heat-shield 4-layer overhead tank keeps water cool in summer.", 8900, 7350, "show", true, false, true, false, 83, { Capacity: "1000 Litres", Layers: "4 Layers", Colour: "White" }],
  ["Supreme WeatherShield 5-Layer Tank 2000L", "supreme-5layer-2000l", "SUP-5L2000", "overhead-tanks", "supreme", "piece", "Heavy-duty 2000-litre 5-layer antibacterial overhead water tank.", 16800, 14200, "show", true, false, false, false, 78, { Capacity: "2000 Litres", Layers: "5 Layers", Colour: "White" }],
  ["Plasto Loft Water Tank 500L", "plasto-loft-tank-500l", "PLS-LFT500", "overhead-tanks", "plasto", "piece", "Rectangular space-saving loft tank for indoor bathroom ceilings.", 4100, 3400, "show", true, false, false, false, 67, { Capacity: "500 Litres", Layers: "2 Layers", Colour: "White" }],
  ["Supreme Underground Sump Tank 2000L", "supreme-ug-tank-2000l", "SUP-UG2000", "underground-tanks", "supreme", "piece", "Ribbed structural-strength underground water storage sump tank.", 21500, 18500, "ask", true, false, false, false, 61, { Capacity: "2000 Litres", Layers: "Heavy Ribbed" }],
  ["Plasto Underground Water Tank 3000L", "plasto-ug-tank-3000l", "PLS-UG3000", "underground-tanks", "plasto", "piece", "Heavy-duty rotomolded underground tank for residential complexes.", 32000, 27500, "ask", false, false, false, false, 55, { Capacity: "3000 Litres" }],

  // GENERAL HARDWARE (10)
  ["Bosch GSB 500W Impact Drill Kit (100 Pcs)", "bosch-gsb-500w-kit", "BSH-500K", "tools", "bosch", "set", "500W corded impact drill with 100-piece masonry/wood/metal bit kit.", 4490, 3450, "show", true, true, false, true, 94, { Power: "500W", Chuck: "13 mm" }],
  ["Bosch GWS 600 Angle Grinder 4 Inch", "bosch-gws-600-grinder", "BSH-GWS6", "tools", "bosch", "piece", "670W 100mm heavy-duty angle grinder for tile & metal cutting.", 3200, 2590, "show", true, false, false, true, 87, { Power: "670W", Disc: "100 mm" }],
  ["Taparia 14-Piece 1/2\" Socket Wrench Set", "taparia-14pc-socket-set", "TAP-BM14", "tools", "taparia", "set", "Chrome-vanadium steel metric socket set with reversible ratchet.", 2350, 1850, "show", true, false, false, false, 79, { Drive: "1/2 inch", Pieces: "14" }],
  ["SS 304 Hex Bolt & Nut Pack M10 x 50mm (50 Pcs)", "ss304-hex-bolt-m10", "TAP-HB10", "fasteners", "taparia", "set", "Corrosion-proof SS 304 hex bolts with matching nuts.", 850, 680, "show", true, false, false, false, 64, { Grade: "SS 304", Size: "M10 x 50mm" }],
  ["Bosch Wedge Anchor Fastener 10x100mm (25 Pcs)", "bosch-wedge-anchor-10", "BSH-WA10", "fasteners", "bosch", "set", "Zinc-plated concrete expansion anchor bolts.", 690, 550, "show", true, false, false, false, 66, { Size: "10x100mm", Pack: "25 Pcs" }],
  ["Mortise Lock Set with SS Handles", "godrej-mortise-lock-ss", "GDJ-ML01", "locks-handles", "taparia", "set", "Satin SS lever handle mortise lock with 6-pin brass cylinder.", 2650, 2150, "show", true, true, false, false, 82, { Material: "SS 304", Keys: "3" }],
  ["Asian Paints Apex Ultima Exterior Paint 20L", "asian-paints-apex-ultima-20l", "AP-ULT20", "paints-adhesives", "asian-paints", "litre", "7-year warranty weatherproof exterior wall emulsion.", 8900, 7400, "show", true, true, false, true, 91, { Pack: "20 Litres", Warranty: "7 Years" }],
  ["Havells 2.5 sq.mm FR PVC Copper Wire (90m)", "havells-25mm-wire-90m", "HAV-W25", "electricals", "havells", "piece", "Flame-retardant 99.97% pure copper house wiring coil.", 2850, 2380, "show", true, true, false, true, 90, { Gauge: "2.5 sq.mm", Length: "90m" }],
  ["Havells Monza EC 15L 5-Star Storage Geyser", "havells-monza-15l-geyser", "HAV-GZ15", "pumps", "havells", "piece", "Feroglas coated 15L vertical storage water heater (8 bar).", 11200, 8950, "show", true, false, true, false, 84, { Capacity: "15 Litres", Rating: "5 Star" }],
  ["Finolex PVC Conduit & Building Pack", "finolex-conduit-pack", "FIN-BM01", "building-material", "finolex", "set", "Heavy-duty electrical PVC conduit & construction accessory bundle.", 1200, 960, "show", false, false, false, false, 59, { Material: "PVC" }],
];

// Each unique product image is assigned to at most ONE product so no image ever repeats.
const UNIQUE_PRODUCT_IMAGES: Record<string, string> = {
  "astral-cpvc-25mm-3m": "/images/cat-pipes.jpg",
  "ashirvad-cpvc-25mm": "/images/cat-pipes-alt.jpg",
  "kajaria-600x600-matt": "/images/cat-tiles.jpg",
  "somany-800x800-glossy": "/images/prod-marble-tiles.jpg",
  "hindware-flora-wall-basin": "/images/cat-sanitaryware.jpg",
  "hindware-sleek-rimless-ewc": "/images/cat-sanitaryware-v2.jpg",
  "jaquar-kubix-pedestal-basin": "/images/cat-sanitaryware-alt.jpg",
  "jaquar-florentine-mixer": "/images/cat-taps.jpg",
  "plasto-3layer-1000l": "/images/cat-tanks.jpg",
  "bosch-gsb-500w-kit": "/images/cat-tools.jpg",
};

export const FALLBACK_PRODUCTS: Product[] = RAW_PRODUCTS.map((r, idx) => {
  const category = catBySlug[r[3]];
  const brand = brandBySlug[r[4]] ?? null;
  const unit = unitBySlug[r[5]] ?? unitBySlug["piece"];
  const imgUrl = UNIQUE_PRODUCT_IMAGES[r[1]] ?? null;
  const id = `p-${idx + 1}`;

  return {
    id,
    name: r[0],
    name_hi: null,
    slug: r[1],
    sku: r[2],
    category_id: category?.id ?? "cat-hw",
    brand_id: brand?.id ?? null,
    unit_id: unit.id,
    description: r[6],
    description_hi: null,
    specs: r[15],
    mrp: null,
    selling_price: null,
    base_price: null,
    price_mode: "ask",
    show_price: false,
    in_stock: r[10],
    is_featured: r[11],
    is_new: r[12],
    is_bestseller: r[13],
    popularity_score: r[14],
    is_placeholder_image: true,
    bought_together_ids: [],
    created_at: now,
    updated_at: now,
    category,
    brand,
    unit,
    images: imgUrl
      ? [{ id: `img-${idx + 1}`, product_id: id, image_url: imgUrl, alt_text: r[0], is_primary: true, sort_order: 0 }]
      : [],
    variants:
      r[1] === "astral-cpvc-25mm-3m"
        ? [
            { id: "v-1", product_id: id, label: "1/2 inch (15mm) × 3m", sku: "AST-CP15-3M", mrp: 280, selling_price: 230, price: 230, in_stock: true, sort_order: 1 },
            { id: "v-2", product_id: id, label: "3/4 inch (20mm) × 3m", sku: "AST-CP20-3M", mrp: 310, selling_price: 255, price: 255, in_stock: true, sort_order: 2 },
            { id: "v-3", product_id: id, label: "1 inch (25mm) × 3m", sku: "AST-CP25-3M", mrp: 420, selling_price: 345, price: 345, in_stock: true, sort_order: 3 },
            { id: "v-4", product_id: id, label: "1 inch (25mm) × 6m", sku: "AST-CP25-6M", mrp: 820, selling_price: 675, price: 675, in_stock: true, sort_order: 4 },
          ]
        : r[1] === "plasto-3layer-1000l"
        ? [
            { id: "v-5", product_id: id, label: "500 Litres", sku: "PLS-500", mrp: 4400, selling_price: 3600, price: 3600, in_stock: true, sort_order: 1 },
            { id: "v-6", product_id: id, label: "1000 Litres", sku: "PLS-1000", mrp: 8200, selling_price: 6800, price: 6800, in_stock: true, sort_order: 2 },
            { id: "v-7", product_id: id, label: "2000 Litres", sku: "PLS-2000", mrp: 15800, selling_price: 13200, price: 13200, in_stock: true, sort_order: 3 },
          ]
        : [],
  };
});
