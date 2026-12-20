export interface ServiceCatalogEntry {
  type: 'SERVICE' | 'STOCK';
  code: string;
  name: string;
  category: string;
  price: number;
}

export interface ServiceMatchResult {
  code: string;
  name: string;
  type: 'SERVICE' | 'STOCK';
  price: number;
  matchMethod: 'exact' | 'base-gender' | 'base-price' | 'fuzzy';
}

const RAW_CATALOG: Array<[ServiceCatalogEntry['type'], string, string, string, number]> = [
  ['SERVICE', '10001', '10 + 3 UA Brightening', '', 0],
  ['SERVICE', '10002', '10+3 Brazilian', '', 0],
  ['SERVICE', '10004', '5 + 1 UA Brightening', '', 6000],
  ['SERVICE', '10005', '5+1 Brazilian- Female', '', 3250],
  ['SERVICE', '10006', '5+1 UA Brightening', '', 6000],
  ['SERVICE', '10008', '50% off BZ', '', 0],
  ['SERVICE', '10009', 'Arms - Female', '', 360],
  ['SERVICE', '10010', 'Back - Female', '', 360],
  ['SERVICE', '10011', 'Bikini - Female', '', 320],
  ['SERVICE', '10012', 'Bikini Brightening', '', 610],
  ['SERVICE', '10013', 'Brazilian - Female', '', 650],
  ['SERVICE', '10014', 'Brazilian Waxing + Bikini Brightening', '', 0],
  ['SERVICE', '10015', 'Brazillian Wax + Bikini + Lower Bum Brightening', '', 0],
  ['SERVICE', '10016', 'Butt Brightening', '', 610],
  ['SERVICE', '10017', 'Butt Cheeks - Female', '', 270],
  ['SERVICE', '10018', 'Chest', '', 320],
  ['SERVICE', '10019', 'Cool Package 1 - Female', '', 1400],
  ['SERVICE', '10021', 'Cool Package 2 - Female', '', 1200],
  ['SERVICE', '10023', 'Cool Package 3 - Female', '', 1160],
  ['SERVICE', '10025', 'Cool Package 4 - Female', '', 960],
  ['SERVICE', '10027', 'Eyebrow Threading - Female', '', 170],
  ['SERVICE', '10028', 'Face - Female', '', 270],
  ['SERVICE', '10029', 'Feet', '', 290],
  ['SERVICE', '10030', 'Full Body - Female', '', 2250],
  ['SERVICE', '10031', 'Full Legs - Female', '', 700],
  ['SERVICE', '10032', 'Half Legs - Female', '', 420],
  ['SERVICE', '10033', 'Hands', '', 220],
  ['SERVICE', '10034', 'Lower Bum and Bikini Brightening', '', 0],
  ['SERVICE', '10035', 'Lower Lip - Female', '', 170],
  ['SERVICE', '10036', 'Trimming', '', 170],
  ['SERVICE', '10037', 'Tummy', '', 270],
  ['SERVICE', '10038', 'Underarm Brightening', '', 400],
  ['SERVICE', '10039', 'Underarm Waxing + Brightening - Female', '', 590],
  ['SERVICE', '10040', 'Underarms - Female', '', 240],
  ['SERVICE', '10041', 'Upper Chest - Female', '', 270],
  ['SERVICE', '10042', 'Upper Lip - Female', '', 170],
  ['SERVICE', '11002', '10+3 Brazilian', '', 0],
  ['SERVICE', '11004', '5 + 1 UA Brightening', '', 0],
  ['SERVICE', '11005', '5+1 Brazilian - Male', '', 3500],
  ['SERVICE', '11008', '50% off BZ', '', 0],
  ['SERVICE', '11009', 'Arms - Male', '', 410],
  ['SERVICE', '11010', 'Back - Male', '', 600],
  ['SERVICE', '11011', 'Bikini - Male', '', 370],
  ['SERVICE', '11013', 'Brazilian - Male', '', 700],
  ['SERVICE', '11014', 'Brazilian Waxing + Bikini Brightening', '', 0],
  ['SERVICE', '11017', 'Butt Cheeks - Male', '', 470],
  ['SERVICE', '11018', 'Chest', '', 600],
  ['SERVICE', '11020', 'Cool Package 1 - Male', '', 1540],
  ['SERVICE', '11022', 'Cool Package 2 - Male', '', 1340],
  ['SERVICE', '11024', 'Cool Package 3 - Male', '', 1300],
  ['SERVICE', '11026', 'Cool Package 4 - Male', '', 1100],
  ['SERVICE', '11027', 'Eyebrow Threading - Male', '', 0],
  ['SERVICE', '11028', 'Face - Male', '', 320],
  ['SERVICE', '11029', 'Feet', '', 340],
  ['SERVICE', '11030', 'Full Body - Male', '', 2920],
  ['SERVICE', '11031', 'Full Legs - Male', '', 780],
  ['SERVICE', '11032', 'Half Legs - Male', '', 500],
  ['SERVICE', '11033', 'Hands', '', 270],
  ['SERVICE', '11035', 'Lower Lip - Male', '', 240],
  ['SERVICE', '11036', 'Trimming', '', 0],
  ['SERVICE', '11037', 'Tummy', '', 320],
  ['SERVICE', '11038', 'Underarm Brightening', '', 420],
  ['SERVICE', '11039', 'Underarm Waxing + Brightening - Male', '', 650],
  ['SERVICE', '11040', 'Underarms - Male', '', 290],
  ['SERVICE', '11041', 'Upper Chest - Male', '', 320],
  ['SERVICE', '11042', 'Upper Lip - Male', '', 200],
  ['SERVICE', '12003', '2 BZ for Php 600', '', 0],
  ['SERVICE', '12007', '5+1 Underarm Diode', '', 6000],
  ['SERVICE', '22004', '10+3 Brazilian (Flavored Wax)', '', 0],
  ['SERVICE', '22005', '10+3 Brazilian Wax (Classic Wax)', '', 6800],
  ['SERVICE', '22006', '10+3 Diode Hair Removal (Bikini)', '', 25000],
  ['SERVICE', '22007', '10+3 Diode Hair Removal (Underarms)', '', 12000],
  ['SERVICE', '22008', '10+3 Pico Laser Whitening  Underarm', '', 0],
  ['SERVICE', '22009', '10+3 Underarm Skin Lightening', '', 0],
  ['SERVICE', '22010', '10+3 Underarms Diode', '', 12000],
  ['SERVICE', '22011', '2 BZ for Php 600 - New Client Promo', '', 600],
  ['SERVICE', '22012', '2 for Laser Diode for 1200', '', 0],
  ['SERVICE', '22013', '2 UA Diode Laser for 1,200', '', 0],
  ['SERVICE', '22014', '5 + 1 Body Scrub', '', 0],
  ['SERVICE', '22015', '5 +1 Bikini Diode', '', 0],
  ['SERVICE', '22016', '5 +1 Pico Laser Whitening (Bikini)', '', 0],
  ['SERVICE', '22017', '5 +1 Pico Laser Whitening (Underarms)', '', 0],
  ['SERVICE', '22018', '5+1 Bikini Diode', '', 0],
  ['SERVICE', '22019', '5+1 Bikini Whitening (Pico)', '', 0],
  ['SERVICE', '22020', '5+1 Brazilian (Classic Wax)', '', 0],
  ['SERVICE', '22021', '5+1 Brazilian (Flavored Wax)', '', 0],
  ['SERVICE', '22022', '5+1 Butt Whitening (Pico)', '', 0],
  ['SERVICE', '22023', '5+1 Diode Hair Removal (Bikini)', '', 12500],
  ['SERVICE', '22024', '5+1 Diode Hair Removal (Half Legs)', '', 12500],
  ['SERVICE', '22025', '5+1 Diode Hair Removal (Underarms)', '', 6000],
  ['SERVICE', '22026', '5+1 Half Legs Diode', '', 0],
  ['SERVICE', '22027', '5+1 Laser Whitening (Bikini)', '', 6000],
  ['SERVICE', '22028', '5+1 Laser Whitening (Buttocks)', '', 6000],
  ['SERVICE', '22029', '5+1 Laser Whitening (Underarms)', '', 6000],
  ['SERVICE', '22030', '5+1 Pico  Laser Whitening  (Underarms)', '', 6000],
  ['SERVICE', '22031', '5+1 Pico Laser Whitening (Butt)', '', 0],
  ['SERVICE', '22032', '5+1 Pico Laser Whitening Bikini', '', 0],
  ['SERVICE', '22033', '5+1 Pico Laser Whitening Butt', '', 0],
  ['SERVICE', '22035', '5+1 Underarm Diode', '', 0],
  ['SERVICE', '22036', '5+1 Underarm Whitening', '', 0],
  ['SERVICE', '22037', '5+1 Underarm Whitening (Pico)', '', 6000],
  ['SERVICE', '22038', '5+1 Underarms Diode', '', 6000],
  ['SERVICE', '22039', 'Add-On Roller', '', 70],
  ['SERVICE', '22040', 'Arms (Classic Wax)', '', 370],
  ['SERVICE', '22041', 'Arms (Flavored Wax)', '', 440],
  ['SERVICE', '22042', 'Back (Classic Wax)', '', 500],
  ['SERVICE', '22043', 'Back (Flavored Wax)', '', 600],
  ['SERVICE', '22044', 'Bikini (Classic Wax)', '', 340],
  ['SERVICE', '22045', 'Bikini (Flavored Wax)', '', 420],
  ['SERVICE', '22046', 'Body Scrub', '', 880],
  ['SERVICE', '22047', 'Brazilian (Classic Wax)', '', 680],
  ['SERVICE', '22048', 'Brazilian (Flavored Wax)', '', 770],
  ['SERVICE', '22049', 'Butt Cheeks (Flavored Wax)', '', 0],
  ['SERVICE', '22050', 'Chest (Classic Wax)', '', 470],
  ['SERVICE', '22051', 'Chest (Flavored Wax)', '', 600],
  ['SERVICE', '22052', 'Diode Hair Removal - Bikini', '', 2500],
  ['SERVICE', '22053', 'Diode Hair Removal - Full Arms', '', 4000],
  ['SERVICE', '22054', 'Diode Hair Removal - Full Legs', '', 4500],
  ['SERVICE', '22055', 'Diode Hair Removal - Half Arms', '', 2000],
  ['SERVICE', '22056', 'Diode Hair Removal - Half Legs', '', 2500],
  ['SERVICE', '22057', 'Diode Hair Removal - Underarms', '', 1200],
  ['SERVICE', '22058', 'Eyebrow Grooming', '', 220],
  ['SERVICE', '22059', 'Face (Classic Wax)', '', 270],
  ['SERVICE', '22060', 'Face (Flavored Wax)', '', 340],
  ['SERVICE', '22061', 'French Tip (Regular Polish)', '', 0],
  ['SERVICE', '22062', 'Full Body (Classic Wax)', '', 2600],
  ['SERVICE', '22063', 'Full Body (Flavored Wax)', '', 2920],
  ['SERVICE', '22064', 'Full Legs (Classic Wax)', '', 720],
  ['SERVICE', '22065', 'Full Legs (Flavored Wax)', '', 780],
  ['SERVICE', '22066', 'LBP - Full Touch Up', '', 470],
  ['SERVICE', '22067', 'Hair Removal Package 1', '', 0],
  ['SERVICE', '22068', 'Hair Removal Package 1 (Flavored Wax)', '', 0],
  ['SERVICE', '22069', 'Hair Removal Package 2', '', 0],
  ['SERVICE', '22070', 'Hair Removal Package 2 (Flavored Wax)', '', 0],
  ['SERVICE', '22071', 'Half Legs (Classic Wax)', '', 440],
  ['SERVICE', '22072', 'Half Legs (Flavored Wax)', '', 500],
  ['SERVICE', '22073', 'Hands ( Classic Wax)', '', 270],
  ['SERVICE', '22074', 'Hands (Flavored Wax)', '', 300],
  ['SERVICE', '22075', 'Laser Bikini', '', 2500],
  ['SERVICE', '22076', 'Laser Diode (Underarms)', '', 1200],
  ['SERVICE', '22077', 'Laser Whitening - Bikini', '', 1200],
  ['SERVICE', '22078', 'Laser Whitening - Buttocks', '', 1200],
  ['SERVICE', '22079', 'Laser Whitening - Underarms', '', 1200],
  ['SERVICE', '22080', 'Lower Lip (Classic Wax)', '', 280],
  ['SERVICE', '22081', 'Manicure with Gel Polish', '', 0],
  ['SERVICE', '22082', 'Skin Lightening - Bikini', '', 1450],
  ['SERVICE', '22083', 'Skin Lightening - Buttocks', '', 1450],
  ['SERVICE', '22084', 'Skin Lightening - Underarms', '', 0],
  ['SERVICE', '22085', 'Skin Lightening (Underarms)', '', 0],
  ['SERVICE', '22086', 'Trimming - Bikini', '', 200],
  ['SERVICE', '22087', 'Tummy (Classic Wax)', '', 320],
  ['SERVICE', '22088', 'Tummy (Flavored Wax)', '', 350],
  ['SERVICE', '22089', 'Underarms (Classic Wax)', '', 250],
  ['SERVICE', '22090', 'Underarms (Flavored Wax)', '', 320],
  ['SERVICE', '22091', 'Upper Lip (Classic Wax)', '', 250],
  ['SERVICE', '32001', '5Plus1 PN Manicure', '', 0],
  ['SERVICE', '32002', '5Plus1 PN Pedicure', '', 0],
  ['SERVICE', '32003', 'Change Polish - Feet  (Regular)', '', 250],
  ['SERVICE', '32004', 'Change Polish - Hands (Regular)', '', 200],
  ['SERVICE', '32005', 'Chocolate Mask', '', 150],
  ['SERVICE', '32006', 'Embellishment (4 Pieces)', '', 100],
  ['SERVICE', '32007', 'Foot Massage (30 Mins.)', '', 300],
  ['SERVICE', '32008', 'Foot Paraffin', '', 600],
  ['SERVICE', '32009', 'Foot Spa', '', 350],
  ['SERVICE', '32010', 'French Tip (Gel Polish)', '', 350],
  ['SERVICE', '32011', 'French Tip (Regular Polish)', '', 150],
  ['SERVICE', '32012', 'Gel Polish Removal (New)', '', 150],
  ['SERVICE', '32013', 'Gel Removal (Hands or Feet)', '', 150],
  ['SERVICE', '32014', 'Hand Massage (30 Mins.)', '', 250],
  ['SERVICE', '32015', 'Hand Paraffin', '', 550],
  ['SERVICE', '32016', 'Hand Spa', '', 300],
  ['SERVICE', '32017', 'Jelly Foot Spa', '', 100],
  ['SERVICE', '32018', 'KIddie Manicure', '', 300],
  ['SERVICE', '32019', 'Kiddie Pamper Package', '', 550],
  ['SERVICE', '32020', 'Kiddie Pedicure', '', 300],
  ['SERVICE', '32021', 'Manicure', '', 200],
  ['SERVICE', '32022', 'Manicure with Gel Polish', '', 650],
  ['SERVICE', '32023', 'Manicure with Organic Polish', '', 400],
  ['SERVICE', '32024', 'Manicure with Regular Polish', '', 400],
  ['SERVICE', '32025', 'Nails Art - Starts at', '', 150],
  ['SERVICE', '32026', 'Package 1 - Pampered', '', 680],
  ['SERVICE', '32027', 'Package 2 - Polished', '', 920],
  ['SERVICE', '32028', 'Package 3 - Prisitine', '', 1650],
  ['SERVICE', '32029', 'Package 4 - Perfection', '', 1950],
  ['SERVICE', '32030', 'Pamper  My Feet', '', 350],
  ['SERVICE', '32031', 'Pedicure', '', 230],
  ['SERVICE', '32032', 'Pedicure with Gel Polish', '', 750],
  ['SERVICE', '32033', 'Pedicure with Organic Polish', '', 450],
  ['SERVICE', '32034', 'Pedicure with Regular Polish', '', 350],
  ['SERVICE', '32035', 'Pink Himalayan Salt (Course) Detox Pink Himalayan Salt (Course) Detox', '', 0],
  ['SERVICE', '32036', 'Rhinestones (20 Pieces)', '', 300],
  ['SERVICE', '32037', 'Russian Manicure', '', 850],
  ['SERVICE', '32038', 'Soft Gel (Passionate)', '', 1000],
  ['SERVICE', '32039', 'Soft Gel Classy ( Passionate)', '', 2000],
  ['SERVICE', '32040', 'Soft Gel Glam (Passionate)', '', 2200],
  ['SERVICE', '32041', 'Soft Gel Minimalist (Passionate)', '', 2000],
  ['SERVICE', '32042', 'Soft Gel Nail Extension', '', 1800],
  ['SERVICE', '32043', 'Soft Gel Nail Extension Refill', '', 900],
  ['SERVICE', '32044', 'Soft Gel Ombre (Passionate)', '', 1800],
  ['SERVICE', '32045', 'Soft Gel Playful (Passionate)', '', 1900],
  ['SERVICE', '32046', 'Soft Gel Removal', '', 450],
  ['SERVICE', '42001', '2 Glamour for 900', '', 900],
  ['SERVICE', '42002', 'Brow Cleaning', '', 170],
  ['SERVICE', '42003', 'Brow Lamination', '', 470],
  ['SERVICE', '42004', 'Brow Tint', '', 470],
  ['SERVICE', '42005', 'Extra Glamour Look', '', 1150],
  ['SERVICE', '42006', 'Fancy Look', '', 650],
  ['SERVICE', '42007', 'Free Full Touch Up or Removal  (Ultra Lavish)', '', 470],
  ['SERVICE', '42008', 'Full Touch Up', '', 470],
  ['SERVICE', '42009', 'Glamour Look', '', 900],
  ['STOCK', '42010', 'Lashlift', '', 900],
  ['SERVICE', '42011', 'Lavish Look', '', 1350],
  ['SERVICE', '42012', 'Removal', '', 370],
  ['SERVICE', '42013', 'Ultra Lavish Look', '', 1700],
  ['SERVICE', '52001', 'Best - Buds Escapade', '', 800],
  ['SERVICE', '52002', 'Dolly-Lady', '', 430],
  ['SERVICE', '52003', "Dolly's Cut", '', 395],
  ['SERVICE', '52004', 'Duo-Cut Journey', '', 810],
  ['SERVICE', '52005', 'First Haircut Ever', '', 450],
  ['SERVICE', '52006', 'First Snip Adventure', '', 800],
  ['SERVICE', '52007', 'Fringe Cut', '', 200],
  ['SERVICE', '52008', 'Mani -Cute', '', 300],
  ['SERVICE', '52009', 'Pa- Cute Package', '', 550],
  ['SERVICE', '52010', 'Pamper  Feet', '', 350],
  ['SERVICE', '52011', 'Pedi-Cute', '', 300],
  ['SERVICE', '52012', 'Robo-Man', '', 430],
  ['SERVICE', '52013', "Robot's Cut", '', 395],
  ['SERVICE', '52014', 'Shampoo', '', 100],
  ['SERVICE', '52015', 'Shampoo with Blowdry', '', 0],
  ['SERVICE', '52016', "Toddler's Cut", '', 420],
  ['SERVICE', '52017', 'Treatment', '', 0],
  ['STOCK', 'BMP - 1', 'EYEBROW - FREE', '', 0],
];

export const SERVICE_CATALOG: ServiceCatalogEntry[] = RAW_CATALOG.map(
  ([type, code, name, category, price]) => ({
    type,
    code,
    name,
    category,
    price,
  })
);

type Gender = 'female' | 'male' | null;

interface IndexedEntry {
  entry: ServiceCatalogEntry;
  normFull: string;
  normBase: string;
  gender: Gender;
  groupPrefix: string;
}

function normalizeName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(\s*new\s*\)|new!/gi, ' ')
    .replace(/\b5\s*\+\s*1\b|\b5plus1\b/g, '5+1')
    .replace(/\b10\s*\+\s*3\b/g, '10+3')
    .replace(/[^a-z0-9+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractGender(rawName: string, code?: string): Gender {
  if (/\bfemale\b/i.test(rawName)) return 'female';
  if (/\bmale\b/i.test(rawName)) return 'male';
  if (code) {
    if (code.startsWith('11')) return 'male';
    if (code.startsWith('10')) return 'female';
  }
  return null;
}

function stripGender(norm: string): string {
  return norm.replace(/\b(female|male)\b/g, '').replace(/\s+/g, ' ').trim();
}

const INDEXED_CATALOG: IndexedEntry[] = SERVICE_CATALOG.map((entry) => {
  const normFull = normalizeName(entry.name);
  const normBase = stripGender(normFull);
  const gender = extractGender(entry.name, entry.code);
  const groupPrefix = entry.code.slice(0, 2);
  return { entry, normFull, normBase, gender, groupPrefix };
});

/**
 * Matches a MyTime service line item to an assigned catalog Code.
 * Handles formatting differences between MyTime ("Arms (Female)") and
 * catalog names ("Arms - Female"), gender-only differences ("Chest (Male)" -> 11018),
 * price disambiguation, and MyTime service_id family hints.
 */
export function matchServiceCatalog(
  displayName: string,
  unitPrice?: number | null,
  mytimeServiceId?: number | null
): ServiceMatchResult | null {
  const trimmed = displayName.trim();
  if (!trimmed) return null;

  const normFull = normalizeName(trimmed);
  const normBase = stripGender(normFull);
  const itemGender = extractGender(trimmed);
  const price = typeof unitPrice === 'number' && Number.isFinite(unitPrice) ? unitPrice : null;

  let best: { indexed: IndexedEntry; score: number; method: ServiceMatchResult['matchMethod'] } | null =
    null;

  for (const indexed of INDEXED_CATALOG) {
    let score = 0;
    let method: ServiceMatchResult['matchMethod'] | null = null;

    if (indexed.normFull === normFull) {
      score += 120;
      method = 'exact';
    } else if (normBase && indexed.normBase === normBase) {
      score += 80;
      method = indexed.gender && itemGender && indexed.gender === itemGender ? 'base-gender' : 'base-price';
    } else {
      continue;
    }

    // Gender alignment
    if (itemGender && indexed.gender) {
      score += itemGender === indexed.gender ? 50 : -80;
    } else if (!itemGender && indexed.gender === 'female') {
      // Neutral items slightly prefer standard/female series over male-specific 11xxx
      score += 5;
    }

    // Price disambiguation (key for Chest 320 vs 600, Tummy 270 vs 320, etc.)
    if (price !== null) {
      if (indexed.entry.price > 0 && Math.abs(indexed.entry.price - price) < 0.01) {
        score += 45;
      } else if (price === 0 && indexed.entry.price === 0) {
        score += 20;
      } else if (indexed.entry.price > 0) {
        // Non-zero priced catalog entry beats placeholder 0-price duplicate when price is positive
        score += 10;
      }
    } else if (indexed.entry.price > 0) {
      score += 10;
    }

    // MyTime service_id family hint (18526=Lay Bare, 18527=Lay Bare Plus, 18525=Lash/Brow)
    if (mytimeServiceId === 18527 && indexed.groupPrefix === '22') {
      score += 25;
    } else if (mytimeServiceId === 18525 && indexed.groupPrefix === '42') {
      score += 25;
    } else if (
      mytimeServiceId === 18526 &&
      (indexed.groupPrefix === '10' || indexed.groupPrefix === '11' || indexed.groupPrefix === '12')
    ) {
      score += 15;
    }

    if (!best || score > best.score) {
      best = { indexed, score, method };
    }
  }

  if (!best || best.score < 50) return null;

  return {
    code: best.indexed.entry.code,
    name: best.indexed.entry.name,
    type: best.indexed.entry.type,
    price: best.indexed.entry.price,
    matchMethod: best.method!,
  };
}
