-- =============================================================================
-- Agrawal Traders - Extended Seed Data (6 Main Categories, 19 Brands, 62 Products)
-- Run in Supabase SQL Editor AFTER running schema.sql
-- =============================================================================

-- 1. Shop Settings
INSERT INTO public.settings (
  shop_name, shop_name_hi, address, address_hi, phone, whatsapp_number,
  email, timings, timings_hi, gst_no, global_price_mode, price_disclaimer, hero_banners
) VALUES (
  'Agrawal Traders',
  'अग्रवाल ट्रेडर्स',
  '[ADDRESS]',
  '[पता]',
  '[NUMBER]',
  '919999999999',
  'info@agrawaltraders.com',
  'Mon-Sat 9:00 AM - 8:00 PM',
  'सोमवार-शनिवार सुबह 9:00 - रात 8:00',
  '[GST NO.]',
  'show',
  'Prices may change, confirm before ordering.',
  '[
    {
      "id": "banner-1",
      "title": "Complete Hardware, Pipes, Tiles & Sanitaryware",
      "titleHi": "संपूर्ण हार्डवेयर, पाइप, टाइल्स और सैनिटरीवेयर",
      "subtitle": "Wholesale & retail prices for homeowners, plumbers, contractors, and builders.",
      "subtitleHi": "घर मालिकों, प्लंबर, ठेकेदारों और बिल्डरों के लिए थोक और खुदरा मूल्य।",
      "ctaText": "Browse Catalogue",
      "ctaTextHi": "कैटलॉग देखें",
      "ctaHref": "/catalogue",
      "imageUrl": "/images/hero-hardware.jpg"
    },
    {
      "id": "banner-2",
      "title": "Authorized Dealer for Top Indian & Global Brands",
      "titleHi": "शीर्ष भारतीय और वैश्विक ब्रांड्स के अधिकृत डीलर",
      "subtitle": "Astral, Finolex, Kajaria, Somany, Jaquar, Hindware, Cera & more with GST billing.",
      "subtitleHi": "एस्ट्रल, फिनोलेक्स, कजारिया, सोमानी, जगुआर, हिंदवेयर और सेरा GST बिलिंग के साथ।",
      "ctaText": "Try Tile Calculator",
      "ctaTextHi": "टाइल कैलकुलेटर देखें",
      "ctaHref": "/tile-calculator",
      "imageUrl": "/images/hero-sanitary.jpg"
    }
  ]'::jsonb
) ON CONFLICT DO NOTHING;

-- 2. Units
INSERT INTO public.units (name, short_label, slug) VALUES
  ('Piece', 'pc', 'piece'),
  ('Metre', 'm', 'metre'),
  ('Length (3 m)', '3m length', 'length-3m'),
  ('Length (6 m)', '6m length', 'length-6m'),
  ('Box', 'box', 'box'),
  ('Sq. Ft.', 'sq.ft', 'sq-ft'),
  ('Kilogram', 'kg', 'kg'),
  ('Litre', 'L', 'litre'),
  ('Set', 'set', 'set')
ON CONFLICT (slug) DO NOTHING;

-- 3. Category Tree (6 Main Categories + Nested Sub-categories)
INSERT INTO public.categories (name, name_hi, slug, parent_id, image_url, description, sort_order) VALUES
  ('Pipes & Fittings', 'पाइप और फिटिंग्स', 'pipes-fittings', NULL, '/images/cat-pipes.jpg', 'PVC, UPVC, CPVC, GI, HDPE pipes and plumbing fittings.', 1),
  ('Tiles', 'टाइल्स', 'tiles', NULL, '/images/cat-tiles.jpg', 'Floor, wall, parking, vitrified, ceramic tiles and adhesives.', 2),
  ('Sanitaryware', 'सैनिटरीवेयर', 'sanitaryware', NULL, '/images/cat-sanitaryware.jpg', 'Wash basins, water closets, flush tanks and urinals.', 3),
  ('Bathroom Fittings', 'बाथरूम फिटिंग्स', 'bathroom-fittings', NULL, '/images/cat-taps.jpg', 'Taps, showers, bath accessories, health faucets and kitchen sinks.', 4),
  ('Water Tanks & Storage', 'पानी की टंकी', 'water-tanks-storage', NULL, '/images/cat-tanks.jpg', 'Overhead and underground water storage tanks.', 5),
  ('General Hardware', 'जनरल हार्डवेयर', 'general-hardware', NULL, '/images/cat-tools.jpg', 'Tools, fasteners, locks, paints, electricals, pumps & building material.', 6)
ON CONFLICT (slug) DO NOTHING;

-- Level 2 Sub-categories
INSERT INTO public.categories (name, name_hi, slug, parent_id, image_url, sort_order)
SELECT v.name, v.name_hi, v.slug, p.id, v.image_url, v.sort_order
FROM (VALUES
  -- Pipes & Fittings
  ('PVC / UPVC Pipes', 'PVC / UPVC पाइप', 'pvc-upvc-pipes', 'pipes-fittings', '/images/cat-pipes.jpg', 1),
  ('CPVC Pipes', 'CPVC पाइप', 'cpvc-pipes', 'pipes-fittings', '/images/cat-pipes.jpg', 2),
  ('GI & HDPE / Agriculture Pipes', 'GI और HDPE पाइप', 'gi-hdpe-pipes', 'pipes-fittings', '/images/cat-pipes.jpg', 3),
  ('Pipe Fittings & Adhesives', 'पाइप फिटिंग्स और सॉल्वेंट', 'pipe-fittings', 'pipes-fittings', '/images/cat-pipes.jpg', 4),
  -- Tiles
  ('Floor & Vitrified Tiles', 'फ्लोर और विट्रीफाइड टाइल्स', 'floor-vitrified-tiles', 'tiles', '/images/cat-tiles.jpg', 1),
  ('Wall & Ceramic Tiles', 'वॉल और सिरेमिक टाइल्स', 'wall-ceramic-tiles', 'tiles', '/images/cat-tiles.jpg', 2),
  ('Parking & Outdoor Tiles', 'पार्किंग और आउटडोर टाइल्स', 'parking-outdoor-tiles', 'tiles', '/images/cat-tiles.jpg', 3),
  ('Bathroom & Kitchen Tiles', 'बाथरूम और किचन टाइल्स', 'bathroom-kitchen-tiles', 'tiles', '/images/cat-tiles.jpg', 4),
  ('Tile Adhesive, Grout & Spacers', 'टाइल एडहेसिव और ग्राउट', 'tile-adhesive-grout', 'tiles', '/images/cat-tiles.jpg', 5),
  -- Sanitaryware
  ('Wash Basins', 'वॉश बेसिन', 'wash-basins', 'sanitaryware', '/images/cat-sanitaryware.jpg', 1),
  ('Water Closets (EWC / Indian)', 'कमोड / टॉयलेट सीट', 'water-closets', 'sanitaryware', '/images/cat-sanitaryware.jpg', 2),
  ('Flush Tanks & Urinals', 'फ्लश टैंक और यूरिनल', 'flush-tanks-urinals', 'sanitaryware', '/images/cat-sanitaryware.jpg', 3),
  -- Bathroom Fittings
  ('Taps & Faucets', 'नल और फॉसेट', 'taps-faucets', 'bathroom-fittings', '/images/cat-taps.jpg', 1),
  ('Showers & Health Faucets', 'शावर और हेल्थ फॉसेट', 'showers-health-faucets', 'bathroom-fittings', '/images/cat-taps.jpg', 2),
  ('Bath Accessories', 'बाथ एक्सेसरीज़', 'bath-accessories', 'bathroom-fittings', '/images/cat-taps.jpg', 3),
  ('Kitchen Sinks', 'किचन सिंक', 'kitchen-sinks', 'bathroom-fittings', '/images/cat-taps.jpg', 4),
  -- Water Tanks & Storage
  ('Overhead Water Tanks', 'ओवरहेड पानी की टंकी', 'overhead-tanks', 'water-tanks-storage', '/images/cat-tanks.jpg', 1),
  ('Underground Water Tanks', 'अंडरग्राउंड टंकी', 'underground-tanks', 'water-tanks-storage', '/images/cat-tanks.jpg', 2),
  -- General Hardware
  ('Tools (Hand & Power)', 'हैंड और पावर टूल्स', 'tools', 'general-hardware', '/images/cat-tools.jpg', 1),
  ('Fasteners (Nuts, Bolts, Screws)', 'नट, बोल्ट और स्क्रू', 'fasteners', 'general-hardware', '/images/cat-tools.jpg', 2),
  ('Locks & Handles', 'ताले और हैंडल', 'locks-handles', 'general-hardware', '/images/cat-tools.jpg', 3),
  ('Paints & Adhesives', 'पेंट और चिपकने वाले', 'paints-adhesives', 'general-hardware', '/images/cat-tools.jpg', 4),
  ('Electricals', 'इलेक्ट्रिकल्स', 'electricals', 'general-hardware', '/images/cat-tools.jpg', 5),
  ('Pumps & Motors', 'पानी के पंप', 'pumps', 'general-hardware', '/images/cat-tools.jpg', 6),
  ('Building Material', 'निर्माण सामग्री', 'building-material', 'general-hardware', '/images/cat-tools.jpg', 7)
) AS v(name, name_hi, slug, parent_slug, image_url, sort_order)
JOIN public.categories p ON p.slug = v.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- 4. Brands (15 Core + 4 Hardware Brands)
INSERT INTO public.brands (name, slug, description, is_featured) VALUES
  ('Plasto', 'plasto', 'ISI-marked PVC pipes, fittings, and multi-layer water tanks.', TRUE),
  ('Supreme', 'supreme', 'India''s leading plastic piping systems and overhead storage tanks.', TRUE),
  ('Astral', 'astral', 'Lead-free CPVC, UPVC, and SWR plumbing systems.', TRUE),
  ('Finolex', 'finolex', 'Durable PVC-U agricultural, plumbing, and SWR pipes.', TRUE),
  ('Ashirvad', 'ashirvad', 'FlowGuard Plus CPVC & uPVC pipes and submersible columns.', TRUE),
  ('Prince', 'prince', 'Easyfit uPVC, Flowfit CPVC, and drainage pipe systems.', TRUE),
  ('Kajaria', 'kajaria', 'India''s No. 1 vitrified floor and ceramic wall tiles.', TRUE),
  ('Somany', 'somany', 'Designer ceramic, glazed vitrified, and sanitaryware.', TRUE),
  ('Johnson', 'johnson', 'H&R Johnson tiles, Endura industrial & bathroom tiles.', TRUE),
  ('Orient Bell', 'orient-bell', 'Quick-look floor, wall, and anti-skid parking tiles.', TRUE),
  ('Nitco', 'nitco', 'Premium marble-finish vitrified and outdoor tiles.', TRUE),
  ('Hindware', 'hindware', 'Ceramic wash basins, commodes, cisterns, and bath fittings.', TRUE),
  ('Cera', 'cera', 'Modern sanitaryware, faucets, and vitrified tiles.', TRUE),
  ('Parryware', 'parryware', 'Trusted bathroom commodes, basins, and brass faucets.', TRUE),
  ('Jaquar', 'jaquar', 'Complete bathing solutions, mixers, showers, and basins.', TRUE),
  ('Bosch', 'bosch', 'German-engineered power tools and drill accessories.', TRUE),
  ('Taparia', 'taparia', 'Precision hand tools and chrome-vanadium wrench sets.', FALSE),
  ('Asian Paints', 'asian-paints', 'Interior & exterior paints, primers, and waterproofing.', FALSE),
  ('Havells', 'havells', 'FR copper wires, MCBs, modular switches, and geysers.', FALSE)
ON CONFLICT (slug) DO NOTHING;

-- 5. Brand <-> Category Links
INSERT INTO public.brand_categories (brand_id, category_id)
SELECT b.id, c.id
FROM (VALUES
  ('plasto', 'pipes-fittings'), ('plasto', 'water-tanks-storage'),
  ('supreme', 'pipes-fittings'), ('supreme', 'water-tanks-storage'),
  ('astral', 'pipes-fittings'), ('astral', 'tiles'),
  ('finolex', 'pipes-fittings'), ('finolex', 'general-hardware'),
  ('ashirvad', 'pipes-fittings'),
  ('prince', 'pipes-fittings'),
  ('kajaria', 'tiles'),
  ('somany', 'tiles'), ('somany', 'sanitaryware'),
  ('johnson', 'tiles'),
  ('orient-bell', 'tiles'),
  ('nitco', 'tiles'),
  ('hindware', 'sanitaryware'), ('hindware', 'bathroom-fittings'),
  ('cera', 'sanitaryware'), ('cera', 'bathroom-fittings'), ('cera', 'tiles'),
  ('parryware', 'sanitaryware'), ('parryware', 'bathroom-fittings'),
  ('jaquar', 'bathroom-fittings'), ('jaquar', 'sanitaryware'),
  ('bosch', 'general-hardware'),
  ('taparia', 'general-hardware'),
  ('asian-paints', 'general-hardware'),
  ('havells', 'general-hardware')
) AS m(brand_slug, cat_slug)
JOIN public.brands b ON b.slug = m.brand_slug
JOIN public.categories c ON c.slug = m.cat_slug
ON CONFLICT DO NOTHING;

-- 6. Category-Based Flexible Attribute Definitions
INSERT INTO public.attributes (category_id, name, slug, input_type, unit, is_filterable, sort_order)
SELECT c.id, a.name, a.slug, a.input_type, a.unit, a.is_filterable, a.sort_order
FROM (VALUES
  -- Pipes
  ('pvc-upvc-pipes', 'Material', 'material', 'select', NULL, TRUE, 1),
  ('pvc-upvc-pipes', 'Size', 'size', 'select', NULL, TRUE, 2),
  ('pvc-upvc-pipes', 'Pressure Class', 'pressure_class', 'select', NULL, TRUE, 3),
  ('pvc-upvc-pipes', 'Length', 'length', 'select', NULL, TRUE, 4),
  ('pvc-upvc-pipes', 'Colour', 'colour', 'select', NULL, TRUE, 5),
  ('cpvc-pipes', 'Material', 'material', 'select', NULL, TRUE, 1),
  ('cpvc-pipes', 'Size', 'size', 'select', NULL, TRUE, 2),
  ('cpvc-pipes', 'Pressure Class', 'pressure_class', 'select', NULL, TRUE, 3),
  ('cpvc-pipes', 'Length', 'length', 'select', NULL, TRUE, 4),
  ('cpvc-pipes', 'Colour', 'colour', 'select', NULL, TRUE, 5),
  ('gi-hdpe-pipes', 'Material', 'material', 'select', NULL, TRUE, 1),
  ('gi-hdpe-pipes', 'Size', 'size', 'select', NULL, TRUE, 2),
  ('gi-hdpe-pipes', 'Pressure Class', 'pressure_class', 'select', NULL, TRUE, 3),
  -- Fittings
  ('pipe-fittings', 'Type', 'type', 'select', NULL, TRUE, 1),
  ('pipe-fittings', 'Size', 'size', 'select', NULL, TRUE, 2),
  ('pipe-fittings', 'Material', 'material', 'select', NULL, TRUE, 3),
  ('pipe-fittings', 'Connection Type', 'connection_type', 'select', NULL, TRUE, 4),
  -- Tiles
  ('floor-vitrified-tiles', 'Size', 'size', 'select', 'mm', TRUE, 1),
  ('floor-vitrified-tiles', 'Finish', 'finish', 'select', NULL, TRUE, 2),
  ('floor-vitrified-tiles', 'Pieces Per Box', 'pieces_per_box', 'number', 'pcs', FALSE, 3),
  ('floor-vitrified-tiles', 'Sq. Ft. Per Box', 'sqft_per_box', 'number', 'sq.ft', FALSE, 4),
  ('floor-vitrified-tiles', 'Thickness', 'thickness', 'select', 'mm', TRUE, 5),
  ('wall-ceramic-tiles', 'Size', 'size', 'select', 'mm', TRUE, 1),
  ('wall-ceramic-tiles', 'Finish', 'finish', 'select', NULL, TRUE, 2),
  ('wall-ceramic-tiles', 'Pieces Per Box', 'pieces_per_box', 'number', 'pcs', FALSE, 3),
  ('wall-ceramic-tiles', 'Sq. Ft. Per Box', 'sqft_per_box', 'number', 'sq.ft', FALSE, 4),
  ('parking-outdoor-tiles', 'Size', 'size', 'select', 'mm', TRUE, 1),
  ('parking-outdoor-tiles', 'Finish', 'finish', 'select', NULL, TRUE, 2),
  ('parking-outdoor-tiles', 'Sq. Ft. Per Box', 'sqft_per_box', 'number', 'sq.ft', FALSE, 3),
  ('bathroom-kitchen-tiles', 'Size', 'size', 'select', 'mm', TRUE, 1),
  ('bathroom-kitchen-tiles', 'Finish', 'finish', 'select', NULL, TRUE, 2),
  ('bathroom-kitchen-tiles', 'Sq. Ft. Per Box', 'sqft_per_box', 'number', 'sq.ft', FALSE, 3),
  -- Wash Basins
  ('wash-basins', 'Type', 'type', 'select', NULL, TRUE, 1),
  ('wash-basins', 'Mounting', 'mounting', 'select', NULL, TRUE, 2),
  ('wash-basins', 'Size', 'size', 'select', NULL, TRUE, 3),
  ('wash-basins', 'Colour', 'colour', 'select', NULL, TRUE, 4),
  -- Water Closets
  ('water-closets', 'Type', 'type', 'select', NULL, TRUE, 1),
  ('water-closets', 'Trap', 'trap', 'select', NULL, TRUE, 2),
  ('water-closets', 'Colour', 'colour', 'select', NULL, TRUE, 3),
  -- Taps & Showers
  ('taps-faucets', 'Finish', 'finish', 'select', NULL, TRUE, 1),
  ('taps-faucets', 'Type', 'type', 'select', NULL, TRUE, 2),
  ('taps-faucets', 'Size', 'size', 'select', NULL, TRUE, 3),
  ('showers-health-faucets', 'Finish', 'finish', 'select', NULL, TRUE, 1),
  ('showers-health-faucets', 'Type', 'type', 'select', NULL, TRUE, 2),
  ('showers-health-faucets', 'Size', 'size', 'select', NULL, TRUE, 3),
  -- Water Tanks
  ('overhead-tanks', 'Capacity', 'capacity', 'select', 'Litres', TRUE, 1),
  ('overhead-tanks', 'Layers', 'layers', 'select', NULL, TRUE, 2),
  ('overhead-tanks', 'Colour', 'colour', 'select', NULL, TRUE, 3),
  ('underground-tanks', 'Capacity', 'capacity', 'select', 'Litres', TRUE, 1),
  ('underground-tanks', 'Layers', 'layers', 'select', NULL, TRUE, 2),
  ('underground-tanks', 'Colour', 'colour', 'select', NULL, TRUE, 3)
) AS a(cat_slug, name, slug, input_type, unit, is_filterable, sort_order)
JOIN public.categories c ON c.slug = a.cat_slug
ON CONFLICT (category_id, slug) DO NOTHING;

-- 7. 62 Realistic Sample Products (Placeholder images flagged with is_placeholder_image = TRUE)
INSERT INTO public.products (
  name, name_hi, slug, sku, category_id, brand_id, unit_id, description,
  mrp, selling_price, base_price, price_mode, show_price, in_stock,
  is_featured, is_new, is_bestseller, popularity_score, is_placeholder_image
)
SELECT
  p.name, p.name_hi, p.slug, p.sku,
  c.id, b.id, u.id, p.description,
  p.mrp, p.selling_price, p.selling_price, p.price_mode, (p.price_mode <> 'ask'), p.in_stock,
  p.is_featured, p.is_new, p.is_bestseller, p.popularity_score, TRUE
FROM (VALUES
  -- PIPES & FITTINGS (14)
  ('Astral CPVC Pro Pipe 25mm (3m)', 'एस्ट्रल CPVC पाइप 25mm (3m)', 'astral-cpvc-25mm-3m', 'AST-CP25', 'cpvc-pipes', 'astral', 'length-3m', 'SDR 11 lead-free CPVC hot & cold water plumbing pipe.', 420, 345, 'show', TRUE, TRUE, FALSE, TRUE, 95),
  ('Astral CPVC Pro Pipe 20mm (3m)', 'एस्ट्रल CPVC पाइप 20mm (3m)', 'astral-cpvc-20mm-3m', 'AST-CP20', 'cpvc-pipes', 'astral', 'length-3m', '3/4 inch SDR 11 CPVC plumbing pipe for residential supply.', 310, 255, 'show', TRUE, FALSE, FALSE, TRUE, 88),
  ('Ashirvad FlowGuard Plus CPVC Pipe 25mm', 'आशीर्वाद CPVC पाइप 25mm', 'ashirvad-cpvc-25mm', 'ASH-CP25', 'cpvc-pipes', 'ashirvad', 'length-3m', 'Lubrizol FlowGuard Plus CPVC pipe for high-temperature water lines.', 435, 360, 'show', TRUE, TRUE, TRUE, FALSE, 82),
  ('Finolex UPVC Plumbing Pipe 25mm SCH 40', 'फिनोलेक्स UPVC पाइप 25mm', 'finolex-upvc-25mm-sch40', 'FIN-UP25', 'pvc-upvc-pipes', 'finolex', 'length-3m', 'Schedule 40 lead-free uPVC cold water plumbing pipe.', 290, 235, 'show', TRUE, FALSE, FALSE, TRUE, 85),
  ('Finolex SWR Ringfit Drainage Pipe 110mm', 'फिनोलेक्स SWR पाइप 110mm', 'finolex-swr-110mm-3m', 'FIN-SWR110', 'pvc-upvc-pipes', 'finolex', 'length-3m', 'Type B heavy-duty SWR soil & waste drainage pipe.', 1050, 890, 'show', TRUE, TRUE, FALSE, TRUE, 90),
  ('Supreme Aquakraft UPVC Pipe 32mm SCH 80', 'सुप्रीम UPVC पाइप 32mm', 'supreme-upvc-32mm-sch80', 'SUP-UP32', 'pvc-upvc-pipes', 'supreme', 'length-3m', 'High-pressure Schedule 80 uPVC pipe for borewell & main lines.', 540, 450, 'show', TRUE, FALSE, FALSE, FALSE, 74),
  ('Prince Easyfit UPVC Pipe 20mm (3m)', 'प्रिंस UPVC पाइप 20mm', 'prince-upvc-20mm', 'PRN-UP20', 'pvc-upvc-pipes', 'prince', 'length-3m', 'UV-stabilized uPVC cold water pipe for concealed & open plumbing.', 240, 195, 'show', TRUE, FALSE, TRUE, FALSE, 70),
  ('Plasto Agri PVC Pipe 90mm 6kg/cm² (6m)', 'प्लास्टो एग्री PVC पाइप 90mm', 'plasto-agri-90mm-6m', 'PLS-AG90', 'gi-hdpe-pipes', 'plasto', 'length-6m', '6-meter agricultural irrigation PVC pipe 6 kg pressure class.', 1480, 1220, 'show', TRUE, FALSE, FALSE, FALSE, 66),
  ('Supreme HDPE Coil Pipe 32mm PN6', 'सुप्रीम HDPE कॉइल पाइप 32mm', 'supreme-hdpe-32mm', 'SUP-HD32', 'gi-hdpe-pipes', 'supreme', 'metre', 'PE-80 black HDPE agriculture & water supply pipe.', 75, 62, 'show', TRUE, FALSE, FALSE, FALSE, 60),
  ('Tata GI Medium Class Pipe 25mm (6m)', 'GI मीडियम क्लास पाइप 25mm', 'gi-medium-pipe-25mm', 'GI-M25', 'gi-hdpe-pipes', 'finolex', 'length-6m', 'Hot-dip galvanized iron pipe for heavy-duty water & structural lines.', 1950, 1680, 'ask', TRUE, FALSE, FALSE, FALSE, 58),
  ('Astral CPVC Brass Elbow 90° (25x15mm)', 'एस्ट्रल ब्रास CPVC एल्बो', 'astral-brass-elbow-25x15', 'AST-BE25', 'pipe-fittings', 'astral', 'piece', 'Leak-proof brass threaded transition elbow for tap points.', 175, 145, 'show', TRUE, FALSE, FALSE, TRUE, 92),
  ('Ashirvad CPVC Tee 25mm', 'आशीर्वाद CPVC टी 25mm', 'ashirvad-cpvc-tee-25mm', 'ASH-T25', 'pipe-fittings', 'ashirvad', 'piece', 'Equal tee fitting for 25mm SDR 11 CPVC lines.', 58, 45, 'show', TRUE, FALSE, FALSE, FALSE, 80),
  ('Prince UPVC Ball Valve 25mm', 'प्रिंस UPVC बॉल वाल्व 25mm', 'prince-ball-valve-25mm', 'PRN-BV25', 'pipe-fittings', 'prince', 'piece', 'Quarter-turn compact uPVC ball valve.', 260, 210, 'show', TRUE, FALSE, FALSE, FALSE, 75),
  ('Astral CPVC Solvent Cement 118ml', 'एस्ट्रल CPVC सॉल्वेंट 118ml', 'astral-cpvc-solvent-118ml', 'AST-SOL118', 'pipe-fittings', 'astral', 'piece', 'Heavy-duty yellow CPVC pipe jointing solvent cement.', 285, 240, 'show', TRUE, FALSE, FALSE, TRUE, 96),

  -- TILES (12)
  ('Kajaria Eternity 600x600mm Matt Vitrified Tile', 'कजारिया 600x600mm मैट टाइल', 'kajaria-600x600-matt', 'KAJ-600M', 'floor-vitrified-tiles', 'kajaria', 'box', 'Double-charge matt stone finish vitrified floor tile (4 pcs / 15.5 sq.ft per box).', 1240, 990, 'show', TRUE, TRUE, FALSE, TRUE, 94),
  ('Somany Duragres 800x800mm Glossy Tile', 'सोमानी 800x800mm ग्लॉसी टाइल', 'somany-800x800-glossy', 'SOM-800G', 'floor-vitrified-tiles', 'somany', 'box', 'Large-format glazed vitrified marble-look floor tile (3 pcs / 20.66 sq.ft per box).', 1950, 1590, 'show', TRUE, TRUE, TRUE, FALSE, 86),
  ('Nitco Onyx Marble 600x1200mm Vitrified Tile', 'निटको 600x1200mm टाइल', 'nitco-600x1200-onyx', 'NIT-612O', 'floor-vitrified-tiles', 'nitco', 'box', 'Premium Italian-vein vitrified slab tile for living rooms (2 pcs / 15.5 sq.ft).', NULL, NULL, 'ask', TRUE, FALSE, TRUE, FALSE, 79),
  ('Orient Bell 300x600mm Satin Wall Tile', 'ओरिएंट बेल 300x600mm वॉल टाइल', 'orient-bell-300x600-satin', 'OBL-306S', 'wall-ceramic-tiles', 'orient-bell', 'box', 'Easy-clean satin ceramic wall tile for interiors (5 pcs / 9.68 sq.ft).', 720, 580, 'show', TRUE, FALSE, FALSE, FALSE, 72),
  ('Kajaria Ceramic Glossy Wall Tile 300x450mm', 'कजारिया 300x450mm वॉल टाइल', 'kajaria-300x450-glossy', 'KAJ-304G', 'wall-ceramic-tiles', 'kajaria', 'box', 'Bright white & grey digital ceramic wall tile (6 pcs / 9 sq.ft).', 620, 495, 'show', TRUE, FALSE, FALSE, TRUE, 84),
  ('Johnson Endura 300x300mm Heavy Parking Tile', 'जॉनसन एंड्यूरा पार्किंग टाइल', 'johnson-endura-parking-300', 'JHN-PRK300', 'parking-outdoor-tiles', 'johnson', 'box', '12mm thick high-load anti-skid outdoor driveway & parking tile (9 pcs / 8.7 sq.ft).', 790, 650, 'show', TRUE, TRUE, FALSE, TRUE, 89),
  ('Nitco Cobble Stone 400x400mm Outdoor Tile', 'निटको 400x400mm आउटडोर टाइल', 'nitco-400x400-outdoor', 'NIT-400O', 'parking-outdoor-tiles', 'nitco', 'box', 'Weather-resistant exterior patio & porch tile (6 pcs / 10.3 sq.ft).', 850, 690, 'show', TRUE, FALSE, FALSE, FALSE, 68),
  ('Cera Anti-Skid Bathroom Floor Tile 300x300mm', 'सेरा बाथरूम फ्लोर टाइल', 'cera-bathroom-300x300', 'CER-BTH300', 'bathroom-kitchen-tiles', 'cera', 'box', 'High-grip matte anti-skid tile for wet bathroom floors (10 pcs / 9.7 sq.ft).', 600, 480, 'show', TRUE, FALSE, FALSE, TRUE, 83),
  ('Somany Subway Kitchen Dado Tile 300x600mm', 'सोमानी किचन वॉल टाइल', 'somany-kitchen-300x600', 'SOM-KIT306', 'bathroom-kitchen-tiles', 'somany', 'box', 'Stain-resistant glossy kitchen backsplash tile (5 pcs / 9.68 sq.ft).', 760, 620, 'show', TRUE, FALSE, TRUE, FALSE, 77),
  ('Astral BondTite Tile Adhesive 20kg', 'एस्ट्रल टाइल एडहेसिव 20kg', 'astral-tile-adhesive-20kg', 'AST-TA20', 'tile-adhesive-grout', 'astral', 'kg', 'Polymer-modified grey cementitious adhesive for floor & wall tiles.', 560, 460, 'show', TRUE, FALSE, FALSE, TRUE, 91),
  ('Johnson Epoxy Tile Grout 1kg Kit', 'जॉनसन इपॉक्सी ग्राउट 1kg', 'johnson-epoxy-grout-1kg', 'JHN-EG1', 'tile-adhesive-grout', 'johnson', 'kg', 'Stain-proof waterproof 2-part epoxy grout for bathroom & kitchen joints.', 680, 550, 'show', TRUE, FALSE, FALSE, FALSE, 76),
  ('Tile Levelling Spacers 2mm (Pack of 100)', 'टाइल स्पेसर 2mm (100 पैक)', 'tile-spacers-2mm-100', 'TIL-SP2', 'tile-adhesive-grout', 'kajaria', 'set', 'Precision 2mm cross spacers for uniform vitrified tile joints.', 150, 110, 'show', TRUE, FALSE, FALSE, FALSE, 65),

  -- SANITARYWARE (10)
  ('Hindware Flora Wall Hung Wash Basin', 'हिंदवेयर फ्लोरा वॉल हंग बेसिन', 'hindware-flora-wall-basin', 'HND-WB01', 'wash-basins', 'hindware', 'piece', 'Compact 550x400mm glossy white vitreous china wall-mounted basin.', 3100, 2450, 'show', TRUE, TRUE, FALSE, TRUE, 90),
  ('Cera Crowne Counter-Top Ceramic Basin', 'सेरा क्राउन काउंटर-टॉप बेसिन', 'cera-crowne-counter-basin', 'CER-CB02', 'wash-basins', 'cera', 'piece', 'Designer rectangular table-top wash basin for vanity counters.', 5200, 4100, 'show', TRUE, FALSE, TRUE, FALSE, 82),
  ('Jaquar Kubix Half Pedestal Wash Basin', 'जगुआर हाफ पेडेस्टल बेसिन', 'jaquar-kubix-pedestal-basin', 'JAQ-PB03', 'wash-basins', 'jaquar', 'piece', 'Architectural square-edge basin with concealed plumbing half pedestal.', 6800, 5600, 'show', TRUE, TRUE, FALSE, FALSE, 79),
  ('Parryware Indus Full Pedestal Basin', 'पैरीवेयर फुल पेडेस्टल बेसिन', 'parryware-indus-pedestal', 'PAR-PB04', 'wash-basins', 'parryware', 'piece', 'Classic full-pedestal ceramic wash basin with overflow hole.', 3800, 3050, 'show', TRUE, FALSE, FALSE, FALSE, 71),
  ('Hindware Sleek One-Piece Rimless EWC', 'हिंदवेयर वन-पीस रिमलेस कमोड', 'hindware-sleek-rimless-ewc', 'HND-WC01', 'water-closets', 'hindware', 'piece', 'S-Trap 220mm siphonic dual-flush rimless commode with soft-close seat.', 12400, 9800, 'show', TRUE, TRUE, FALSE, TRUE, 93),
  ('Cera Campbell Wall Hung EWC', 'सेरा वॉल हंग कमोड', 'cera-campbell-wall-hung', 'CER-WC02', 'water-closets', 'cera', 'piece', 'P-Trap space-saving wall-hung water closet with UF soft-close cover.', 9600, 7900, 'show', TRUE, FALSE, FALSE, FALSE, 84),
  ('Parryware Niagara Indian Orissa Pan 23"', 'पैरीवेयर इंडियन उड़ीसा पैन 23"', 'parryware-orissa-pan-23', 'PAR-IP23', 'water-closets', 'parryware', 'piece', 'Heavy-duty glossy white Indian squatting pan (580mm).', 2100, 1650, 'show', TRUE, FALSE, FALSE, TRUE, 87),
  ('Jaquar Laguna Concealed Flush Tank', 'जगुआर कंसील्ड फ्लश टैंक', 'jaquar-concealed-flush-tank', 'JAQ-FT01', 'flush-tanks-urinals', 'jaquar', 'piece', '3/6L dual-flush concealed cistern body with chrome actuator plate.', 6500, 5200, 'show', TRUE, FALSE, TRUE, FALSE, 75),
  ('Hindware Sleek Dual Flush Cistern 10L', 'हिंदवेयर फ्लश टैंक 10L', 'hindware-flush-cistern-10l', 'HND-FT10', 'flush-tanks-urinals', 'hindware', 'piece', 'Wall-mounted ABS slim dual-flush tank for EWC & Indian pans.', 2200, 1750, 'show', TRUE, FALSE, FALSE, FALSE, 73),
  ('Cera Flat Back Ceramic Urinal', 'सेरा सिरेमिक यूरिनल', 'cera-flat-back-urinal', 'CER-UR01', 'flush-tanks-urinals', 'cera', 'piece', 'Commercial & home white vitreous china wall urinal with spreader.', 2800, 2250, 'show', TRUE, FALSE, FALSE, FALSE, 62),

  -- BATHROOM FITTINGS (10)
  ('Jaquar Florentine Single Lever Basin Mixer', 'जगुआर बेसिन मिक्सर', 'jaquar-florentine-mixer', 'JAQ-FLR01', 'taps-faucets', 'jaquar', 'piece', 'Solid brass mirror-chrome single lever basin mixer with braided hoses.', 4250, 3450, 'show', TRUE, TRUE, FALSE, TRUE, 94),
  ('Jaquar Continental Bib Cock Tap', 'जगुआर बिब कॉक नल', 'jaquar-continental-bib-cock', 'JAQ-BIB02', 'taps-faucets', 'jaquar', 'piece', 'Classic chrome-plated brass bib cock with foam-flow aerator.', 1250, 990, 'show', TRUE, FALSE, FALSE, TRUE, 88),
  ('Cera Black Matt Pillar Cock Tap', 'सेरा ब्लैक मैट पिलर कॉक', 'cera-black-pillar-cock', 'CER-BLK01', 'taps-faucets', 'cera', 'piece', 'Modern matte black PVD finish wash basin pillar tap.', 2450, 1980, 'show', TRUE, FALSE, TRUE, FALSE, 78),
  ('Parryware Swan Neck Sink Tap', 'पैरीवेयर स्वान नेक सिंक टैप', 'parryware-swan-neck-tap', 'PAR-SWN01', 'taps-faucets', 'parryware', 'piece', '360-degree swivel spout wall-mounted kitchen sink tap.', 1850, 1490, 'show', TRUE, FALSE, FALSE, FALSE, 74),
  ('Jaquar Overhead Rain Shower 200mm', 'जगुआर रेन शावर 200mm', 'jaquar-rain-shower-200', 'JAQ-SHW01', 'showers-health-faucets', 'jaquar', 'piece', 'Ultra-slim SS 304 8-inch rain shower with anti-scale silicon nozzles.', 3300, 2650, 'show', TRUE, TRUE, FALSE, TRUE, 86),
  ('Hindware ABS Health Faucet Jet Spray', 'हिंदवेयर हेल्थ फॉसेट जेट स्प्रे', 'hindware-health-faucet', 'HND-HF01', 'showers-health-faucets', 'hindware', 'set', 'High-pressure chrome ABS jet spray gun with 1m SS flexible tube.', 850, 650, 'show', TRUE, FALSE, FALSE, TRUE, 91),
  ('Cera 3-Mode Hand Shower with Hose', 'सेरा 3-मोड हैंड शावर', 'cera-3mode-hand-shower', 'CER-HS03', 'showers-health-faucets', 'cera', 'set', 'Rain, massage & mist 3-function hand shower with 1.5m tube.', 1450, 1150, 'show', TRUE, FALSE, FALSE, FALSE, 70),
  ('Jaquar Continental 6-Pc Bath Accessory Set', 'जगुआर 6-पीस बाथरूम सेट', 'jaquar-6pc-accessory-set', 'JAQ-ACC06', 'bath-accessories', 'jaquar', 'set', 'Towel rod, ring, soap dish, tumbler, robe hook & paper holder.', 5900, 4850, 'show', TRUE, FALSE, FALSE, FALSE, 76),
  ('SS 304 2-Tier Corner Glass Shelf', 'एसएस 304 कॉर्नर शेल्फ', 'ss304-corner-shelf', 'CER-SHF02', 'bath-accessories', 'cera', 'piece', 'Rust-proof SS 304 & 8mm toughened glass bathroom corner caddy.', 1490, 1150, 'show', TRUE, FALSE, FALSE, FALSE, 69),
  ('Cera Double Bowl SS 304 Kitchen Sink (37x18")', 'सेरा डबल बाउल किचन सिंक', 'cera-double-bowl-sink', 'CER-DB37', 'kitchen-sinks', 'cera', 'piece', 'Heavy-gauge glossy SS 304 double bowl kitchen sink with waste coupling.', 9500, 7800, 'show', TRUE, TRUE, FALSE, FALSE, 81),

  -- WATER TANKS & STORAGE (6)
  ('Sintex Triple-Layer Overhead Tank 1000L', 'सिंटेक्स 3-लेयर टंकी 1000L', 'sintex-3layer-1000l', 'SNT-1000', 'overhead-tanks', 'plasto', 'piece', '100% virgin food-grade UV-stabilized 3-layer white water tank.', 8200, 6800, 'show', TRUE, TRUE, FALSE, TRUE, 95),
  ('Plasto 4-Layer Foam Insulated Tank 1000L', 'प्लास्टो 4-लेयर टंकी 1000L', 'plasto-4layer-1000l', 'PLS-4L1000', 'overhead-tanks', 'plasto', 'piece', 'Heat-shield 4-layer overhead tank keeps water cool in summer.', 8900, 7350, 'show', TRUE, FALSE, TRUE, FALSE, 83),
  ('Supreme WeatherShield 5-Layer Tank 2000L', 'सुप्रीम 5-लेयर टंकी 2000L', 'supreme-5layer-2000l', 'SUP-5L2000', 'overhead-tanks', 'supreme', 'piece', 'Heavy-duty 2000-litre 5-layer antibacterial overhead water tank.', 16800, 14200, 'show', TRUE, FALSE, FALSE, FALSE, 78),
  ('Plasto Loft Water Tank 500L', 'प्लास्टो लॉफ्ट टैंक 500L', 'plasto-loft-tank-500l', 'PLS-LFT500', 'overhead-tanks', 'plasto', 'piece', 'Rectangular space-saving loft tank for indoor bathroom ceilings.', 4100, 3400, 'show', TRUE, FALSE, FALSE, FALSE, 67),
  ('Supreme Underground Sump Tank 2000L', 'सुप्रीम अंडरग्राउंड टैंक 2000L', 'supreme-ug-tank-2000l', 'SUP-UG2000', 'underground-tanks', 'supreme', 'piece', 'Ribbed structural-strength underground water storage sump tank.', 21500, 18500, 'ask', TRUE, FALSE, FALSE, FALSE, 61),
  ('Plasto Underground Water Tank 3000L', 'प्लास्टो अंडरग्राउंड टैंक 3000L', 'plasto-ug-tank-3000l', 'PLS-UG3000', 'underground-tanks', 'plasto', 'piece', 'Heavy-duty rotomolded underground tank for residential complexes.', 32000, 27500, 'ask', FALSE, FALSE, FALSE, FALSE, 55),

  -- GENERAL HARDWARE (10)
  ('Bosch GSB 500W Impact Drill Kit (100 Pcs)', 'बॉश GSB 500W ड्रिल किट', 'bosch-gsb-500w-kit', 'BSH-500K', 'tools', 'bosch', 'set', '500W corded impact drill with 100-piece masonry/wood/metal bit kit.', 4490, 3450, 'show', TRUE, TRUE, FALSE, TRUE, 94),
  ('Bosch GWS 600 Angle Grinder 4 Inch', 'बॉश GWS 600 एंगल ग्राइंडर', 'bosch-gws-600-grinder', 'BSH-GWS6', 'tools', 'bosch', 'piece', '670W 100mm heavy-duty angle grinder for tile & metal cutting.', 3200, 2590, 'show', TRUE, FALSE, FALSE, TRUE, 87),
  ('Taparia 14-Piece 1/2" Socket Wrench Set', 'टपारिया 14-पीस सॉकेट सेट', 'taparia-14pc-socket-set', 'TAP-BM14', 'tools', 'taparia', 'set', 'Chrome-vanadium steel metric socket set with reversible ratchet.', 2350, 1850, 'show', TRUE, FALSE, FALSE, FALSE, 79),
  ('SS 304 Hex Bolt & Nut Pack M10 x 50mm (50 Pcs)', 'SS 304 हेक्स बोल्ट पैक M10', 'ss304-hex-bolt-m10', 'TAP-HB10', 'fasteners', 'taparia', 'set', 'Corrosion-proof SS 304 hex bolts with matching nuts.', 850, 680, 'show', TRUE, FALSE, FALSE, FALSE, 64),
  ('Bosch Wedge Anchor Fastener 10x100mm (25 Pcs)', 'बॉश वेज एंकर 10x100mm', 'bosch-wedge-anchor-10', 'BSH-WA10', 'fasteners', 'bosch', 'set', 'Zinc-plated concrete expansion anchor bolts.', 690, 550, 'show', TRUE, FALSE, FALSE, FALSE, 66),
  ('Godrej Mortise Lock Set with SS Handles', 'गोदरेज मोर्टिज़ लॉक सेट', 'godrej-mortise-lock-ss', 'GDJ-ML01', 'locks-handles', 'taparia', 'set', 'Satin SS lever handle mortise lock with 6-pin brass cylinder.', 2650, 2150, 'show', TRUE, TRUE, FALSE, FALSE, 82),
  ('Asian Paints Apex Ultima Exterior Paint 20L', 'एशियन पेंट्स एपेक्स अल्टीमा 20L', 'asian-paints-apex-ultima-20l', 'AP-ULT20', 'paints-adhesives', 'asian-paints', 'litre', '7-year warranty weatherproof exterior wall emulsion.', 8900, 7400, 'show', TRUE, TRUE, FALSE, TRUE, 91),
  ('Havells 2.5 sq.mm FR PVC Copper Wire (90m)', 'हैवेल्स 2.5 sq.mm कॉपर वायर', 'havells-25mm-wire-90m', 'HAV-W25', 'electricals', 'havells', 'piece', 'Flame-retardant 99.97% pure copper house wiring coil.', 2850, 2380, 'show', TRUE, TRUE, FALSE, TRUE, 90),
  ('Havells Monza EC 15L 5-Star Storage Geyser', 'हैवेल्स 15L 5-स्टार गीज़र', 'havells-monza-15l-geyser', 'HAV-GZ15', 'pumps', 'havells', 'piece', 'Feroglas coated 15L vertical storage water heater (8 bar).', 11200, 8950, 'show', TRUE, FALSE, TRUE, FALSE, 84),
  ('Finolex PVC Conduit & TileFixo Building Pack', 'फिनोलेक्स बिल्डिंग मटेरियल पैक', 'finolex-conduit-pack', 'FIN-BM01', 'building-material', 'finolex', 'set', 'Heavy-duty electrical PVC conduit & construction accessory bundle.', 1200, 960, 'show', FALSE, FALSE, FALSE, FALSE, 59)
) AS p(name, name_hi, slug, sku, cat_slug, brand_slug, unit_slug, description, mrp, selling_price, price_mode, in_stock, is_featured, is_new, is_bestseller, popularity_score)
JOIN public.categories c ON c.slug = p.cat_slug
LEFT JOIN public.brands b ON b.slug = p.brand_slug
LEFT JOIN public.units u ON u.slug = p.unit_slug
ON CONFLICT (slug) DO NOTHING;

-- 8. Product Images (flagged as placeholder)
INSERT INTO public.product_images (product_id, image_url, alt_text, is_primary, sort_order)
SELECT
  pr.id,
  COALESCE(c.image_url, '/images/cat-tools.jpg'),
  pr.name,
  TRUE,
  0
FROM public.products pr
JOIN public.categories c ON c.id = pr.category_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_images pi WHERE pi.product_id = pr.id
);

-- 9. Sample Variants
INSERT INTO public.product_variants (product_id, label, sku, mrp, selling_price, price, in_stock, sort_order)
SELECT pr.id, v.label, v.sku, v.mrp, v.selling_price, v.selling_price, TRUE, v.sort_order
FROM public.products pr
JOIN (VALUES
  ('astral-cpvc-25mm-3m', '1/2 inch (15mm) × 3m', 'AST-CP15-3M', 280, 230, 1),
  ('astral-cpvc-25mm-3m', '3/4 inch (20mm) × 3m', 'AST-CP20-3M', 310, 255, 2),
  ('astral-cpvc-25mm-3m', '1 inch (25mm) × 3m', 'AST-CP25-3M', 420, 345, 3),
  ('astral-cpvc-25mm-3m', '1 inch (25mm) × 6m', 'AST-CP25-6M', 820, 675, 4),
  ('kajaria-600x600-matt', '600x600 mm (Ivory)', 'KAJ-600M-IV', 1240, 990, 1),
  ('kajaria-600x600-matt', '600x600 mm (Slate Grey)', 'KAJ-600M-SG', 1290, 1040, 2),
  ('sintex-3layer-1000l', '500 Litres', 'SNT-500', 4400, 3600, 1),
  ('sintex-3layer-1000l', '1000 Litres', 'SNT-1000', 8200, 6800, 2),
  ('sintex-3layer-1000l', '2000 Litres', 'SNT-2000', 15800, 13200, 3)
) AS v(slug, label, sku, mrp, selling_price, sort_order) ON pr.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_variants pv WHERE pv.product_id = pr.id
);

-- 10. Attribute Values for Key Products (drives filters & Tile Calculator)
INSERT INTO public.attribute_values (product_id, attribute_id, value)
SELECT pr.id, attr.id, av.val
FROM (VALUES
  ('astral-cpvc-25mm-3m', 'material', 'CPVC'),
  ('astral-cpvc-25mm-3m', 'size', '25mm (1")'),
  ('astral-cpvc-25mm-3m', 'pressure_class', 'SCH 40 / SDR 11'),
  ('astral-cpvc-25mm-3m', 'length', '3 m'),
  ('astral-cpvc-25mm-3m', 'colour', 'Cream'),
  ('finolex-upvc-25mm-sch40', 'material', 'UPVC'),
  ('finolex-upvc-25mm-sch40', 'size', '25mm (1")'),
  ('finolex-upvc-25mm-sch40', 'pressure_class', 'SCH 40'),
  ('finolex-upvc-25mm-sch40', 'length', '3 m'),
  ('finolex-upvc-25mm-sch40', 'colour', 'White'),
  ('finolex-swr-110mm-3m', 'material', 'PVC'),
  ('finolex-swr-110mm-3m', 'size', '110mm (4")'),
  ('finolex-swr-110mm-3m', 'pressure_class', '4 kg'),
  ('finolex-swr-110mm-3m', 'length', '3 m'),
  ('finolex-swr-110mm-3m', 'colour', 'Grey'),
  ('kajaria-600x600-matt', 'size', '600x600'),
  ('kajaria-600x600-matt', 'finish', 'Matt'),
  ('kajaria-600x600-matt', 'pieces_per_box', '4'),
  ('kajaria-600x600-matt', 'sqft_per_box', '15.5'),
  ('kajaria-600x600-matt', 'thickness', '9 mm'),
  ('somany-800x800-glossy', 'size', '800x800'),
  ('somany-800x800-glossy', 'finish', 'Glossy'),
  ('somany-800x800-glossy', 'pieces_per_box', '3'),
  ('somany-800x800-glossy', 'sqft_per_box', '20.66'),
  ('somany-800x800-glossy', 'thickness', '9.5 mm'),
  ('orient-bell-300x600-satin', 'size', '300x600'),
  ('orient-bell-300x600-satin', 'finish', 'Satin'),
  ('orient-bell-300x600-satin', 'pieces_per_box', '5'),
  ('orient-bell-300x600-satin', 'sqft_per_box', '9.68'),
  ('hindware-sleek-rimless-ewc', 'type', 'EWC'),
  ('hindware-sleek-rimless-ewc', 'trap', 'S-Trap'),
  ('hindware-sleek-rimless-ewc', 'colour', 'White'),
  ('cera-campbell-wall-hung', 'type', 'EWC'),
  ('cera-campbell-wall-hung', 'trap', 'P-Trap'),
  ('cera-campbell-wall-hung', 'colour', 'White'),
  ('parryware-orissa-pan-23', 'type', 'Indian'),
  ('parryware-orissa-pan-23', 'trap', 'S-Trap'),
  ('parryware-orissa-pan-23', 'colour', 'White'),
  ('jaquar-florentine-mixer', 'finish', 'Chrome'),
  ('cera-black-pillar-cock', 'finish', 'Black'),
  ('sintex-3layer-1000l', 'capacity', '1000 Litres'),
  ('sintex-3layer-1000l', 'layers', '3 Layers'),
  ('sintex-3layer-1000l', 'colour', 'White')
) AS av(prod_slug, attr_slug, val)
JOIN public.products pr ON pr.slug = av.prod_slug
JOIN public.attributes attr ON attr.category_id = pr.category_id AND attr.slug = av.attr_slug
ON CONFLICT (product_id, attribute_id) DO NOTHING;
