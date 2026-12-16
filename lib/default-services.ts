export interface DefaultServiceSeed {
  department: string;
  name: string;
  price: number;
  sort_order: number;
}

const RAW_CATALOG: Array<[string, string, number]> = [
  // Haircut
  ["Haircut", "Men's cut", 70],
  ["Haircut", "Ladies cut", 80],
  ["Haircut", "Children (+5 Yrs.)", 70],
  ["Haircut", "Children (-5 Yrs.)", 50],
  ["Haircut", "Cut & Dye (Black)", 150],
  ["Haircut", "Cut & Dye (Bleach)", 200],
  ["Haircut", "Cut & Dye (Other Colors)", 250],
  ["Haircut", "Cut & Dye (Maroon)", 250],
  ["Haircut", "Cut & Dye (Inecto)", 180],
  ["Haircut", "S-curl & Cut", 180],
  ["Haircut", "S-curl Only", 120],
  ["Haircut", "Chis cop (Machine)", 50],
  ["Haircut", "Chis cop (Razor)", 70],

  // Dreadlocks
  ["Dreadlocks", "Starting (R300–R450)", 300],
  ["Dreadlocks", "Wash, Twist & Style (R170–R300)", 170],
  ["Dreadlocks", "Twist only", 130],
  ["Dreadlocks", "Wash only", 70],
  ["Dreadlocks", "Styling only (R80–R150)", 80],
  ["Dreadlocks", "Treatment (R100–R150)", 100],
  ["Dreadlocks", "Dye (R70–R100)", 70],
  ["Dreadlocks", "Bleach", 100],
  ["Dreadlocks", "Extension", 450],
  ["Dreadlocks", "Crouching (R250–R400)", 250],
  ["Dreadlocks", "Crouching & Styling", 300],

  // Manicure
  ["Manicure", "Gel overlay", 130],
  ["Manicure", "Full Tips (Stick-on) (R140–R180)", 140],
  ["Manicure", "Acrylic with Tips (R190–R300)", 190],
  ["Manicure", "Acrylic Overlay (R150–R170)", 150],
  ["Manicure", "Refill (R170–R200)", 170],
  ["Manicure", "Tips & Gel (R180–R200)", 180],
  ["Manicure", "Buff & Shine (R50–R100)", 50],

  // Pedicure
  ["Pedicure", "Gel", 130],
  ["Pedicure", "Tips", 140],
  ["Pedicure", "French Tips", 150],
  ["Pedicure", "Acrylic (R170–R200)", 170],
  ["Pedicure", "Foot Scrub", 250],
  ["Pedicure", "Foot Scrub with Gel", 300],

  // Lashes
  ["Lashes", "Lashes", 0],
  ["Lashes", "Lashes Fill", 0],
  ["Lashes", "Lashes soak", 50],

  // Retail
  ["Retail", "Straight Hairpiece (R80–R150)", 80],
  ["Retail", "Curly Hairpiece (R80–R150)", 80],
  ["Retail", "Cuticle oil", 0],
  ["Retail", "Hand cream", 0],
  ["Retail", "Chapter 2000 (R80–R150)", 80],
  ["Retail", "Sedglo Hair food", 100],
  ["Retail", "Sedglo Dread Spray", 100],
  ["Retail", "Mercy Cream", 80],
  ["Retail", "FanBat -A", 100],
  ["Retail", "Joy Ointment", 80],
  ["Retail", "Hot water Hairpiece", 25],
  ["Retail", "Wigs", 0],
  ["Retail", "Closures", 0],

  // Adults Braids
  ["Adults Braids", "Benny & Betty (R150–R180)", 150],
  ["Adults Braids", "Bonding", 300],
  ["Adults Braids", "Dry Perm", 200],
  ["Adults Braids", "Wet Perm", 250],
  ["Adults Braids", "Freehand Small lines", 180],
  ["Adults Braids", "Freehand Medium", 150],
  ["Adults Braids", "Fish Bone (R250–R350)", 250],
  ["Adults Braids", "Wig lines", 130],
  ["Adults Braids", "Straight back (R280–R320)", 280],
  ["Adults Braids", "Straight up (R350–R380)", 350],
  ["Adults Braids", "Straight up (Big lines) (R280–R320)", 280],
  ["Adults Braids", "Straight up (small lines)", 350],
  ["Adults Braids", "Tribal Braids (short) (R480–R550)", 480],
  ["Adults Braids", "Tribal Braids (long) (R580–R600)", 580],
  ["Adults Braids", "Normal Braids (R480–R600)", 480],
  ["Adults Braids", "Beaded Braids", 550],
  ["Adults Braids", "Knotless Braids (R550–R700)", 550],
  ["Adults Braids", "Pondo (Natural hair)", 200],
  ["Adults Braids", "Pondo (Relaxed hair) (R180–R220)", 180],
  ["Adults Braids", "Needle (R180–R250)", 180],
  ["Adults Braids", "Installation (R250–R350)", 250],
  ["Adults Braids", "Installation with Lines", 350],
  ["Adults Braids", "Sowing / Bonding (R300–R380)", 300],
  ["Adults Braids", "Razor Cut", 350],
  ["Adults Braids", "Dry curl", 200],
  ["Adults Braids", "Pick & Drop (R380–R450)", 380],
  ["Adults Braids", "Stitching (R250–R280)", 250],
  ["Adults Braids", "Pineapple / Popcorn", 200],
  ["Adults Braids", "Pineapple / Popcorn + Relaxer", 280],
  ["Adults Braids", "Soft Dread (singles in front)", 0],
  ["Adults Braids", "Soft Dread", 450],
  ["Adults Braids", "Pixie Cut", 0],
  ["Adults Braids", "Finger waves", 250],
  ["Adults Braids", "Big Braids (R350–R380)", 350],
  ["Adults Braids", "Fish Bones", 250],

  // Relaxers
  ["Relaxers", "Dark & Lovely", 180],
  ["Relaxers", "Restore", 120],
  ["Relaxers", "Revlon", 120],
  ["Relaxers", "Soft & Free", 100],
  ["Relaxers", "Easy waves", 100],

  // Other Combos
  ["Other Combos", "Blow out", 100],
  ["Other Combos", "Treatment (Dark & Lovely)", 150],
  ["Other Combos", "Treatment (Cholesterol)", 130],
  ["Other Combos", "Dark & Lovely + Treatment", 330],

  // Teenage Prices
  ["Teenage Prices", "Benny & Betty (R180–R200)", 180],
  ["Teenage Prices", "Freehand (R130–R180)", 130],
  ["Teenage Prices", "Freehand 2 Pondo's (R200–R220)", 200],
  ["Teenage Prices", "Big lines stitch (R200–R250)", 200],
  ["Teenage Prices", "Straight back (R250–R280)", 250],
  ["Teenage Prices", "Straight up (R280–R320)", 280],
  ["Teenage Prices", "Straight up 2 Pondo's", 320],
  ["Teenage Prices", "Tribal braids (R380–R450)", 380],
  ["Teenage Prices", "Knotless braid (R480–R500)", 480],
  ["Teenage Prices", "Big braid (R350–R380)", 350],
  ["Teenage Prices", "Needles (R180–R220)", 180],

  // Kids Braids
  ["Kids Braids", "Benny & Betty (R180–R200)", 180],
  ["Kids Braids", "Freehand (R130–R180)", 130],
  ["Kids Braids", "Freehand (two Pondo) (R180–R200)", 180],
  ["Kids Braids", "Big lines", 120],
  ["Kids Braids", "Straight back (R200–R250)", 200],
  ["Kids Braids", "Straight up (R250–R280)", 250],
  ["Kids Braids", "Straight up (two pondo) (R250–R280)", 250],
  ["Kids Braids", "Tribal Braids (R350–R400)", 350],
  ["Kids Braids", "Knotless Braids (R350–R380)", 350],
  ["Kids Braids", "Big Braids (R250–R280)", 250],
];

export const DEFAULT_SERVICES: DefaultServiceSeed[] = RAW_CATALOG.map(
  ([department, name, price], idx) => ({
    department,
    name,
    price,
    sort_order: idx + 1,
  })
);
