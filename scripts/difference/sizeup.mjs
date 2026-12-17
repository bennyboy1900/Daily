// Objects for "difference" v4 (size it up): one fixed reference with a known real size, one
// object you scale beside it. Every size is a concrete model or a defined standard, checked
// against the cited Wikipedia article (Dec 2026). `dim` is the measure that counts and how it
// maps onto the outline: height/diameter → outline height, length/width → outline width.
// `ar`: real width / height of the side shown, when the source gives both; the outline is
// stretched to it. `axis` overrides the outline axis (planes are drawn from above, nose up).
// Icons "circle" and "box" are drawn by the game itself. `ref`: familiar enough to be the fixed reference. Icons: Phosphor Icons 2.1.1 (MIT).
//
//   node scripts/difference/trace.mjs package/assets/fill --sizeup
const W = (page) => `https://en.wikipedia.org/wiki/${page}`;

export const SIZEUP = [
  // pocket and desk
  { id: "credit-card", name: "Credit card", icon: "credit-card", dim: "width", cm: 8.56, ar: 85.6 / 53.98, ref: true, src: W("ISO/IEC_7810"), note: "ISO/IEC 7810 ID-1: 85.60 × 53.98 mm" },
  { id: "euro-2", name: "2 euro coin", icon: "circle", dim: "diameter", cm: 2.575, ref: true, src: W("2_euro_coin"), note: "Diameter 25.75 mm" },
  { id: "euro-20", name: "20 euro note", icon: "money", dim: "width", cm: 13.3, ar: 133 / 72, ref: true, src: W("20_euro_note"), note: "133 × 72 mm" },
  { id: "dollar-1", name: "US one-dollar bill", icon: "money", dim: "width", cm: 15.6, ar: 156 / 66.3, src: W("United_States_one-dollar_bill"), note: "6.14 × 2.61 in (156 × 66.3 mm)" },
  { id: "aa", name: "AA battery", icon: "battery-vertical-full", dim: "height", cm: 5.05, ref: true, src: W("AA_battery"), note: "49.5–50.5 mm long including the terminal" },
  { id: "d-cell", name: "D battery", icon: "battery-vertical-full", dim: "height", cm: 6.15, src: W("D_battery"), note: "Overall length 61.5 mm" },
  { id: "post-it", name: "Post-it note", icon: "note-blank", dim: "width", cm: 7.6, ref: true, src: W("Post-it_Note"), note: "The typical Post-it is 3 × 3 in (76 mm)" },
  { id: "a4", name: "A4 sheet", icon: "file", dim: "height", cm: 29.7, ar: 210 / 297, ref: true, src: W("Paper_size"), note: "ISO 216 A4: 210 × 297 mm" },
  { id: "iphone-15", name: "iPhone 15", icon: "device-mobile", dim: "height", cm: 14.76, ar: 71.6 / 147.6, ref: true, src: W("IPhone_15"), note: "H 147.6 mm, W 71.6 mm" },
  { id: "ipad-10", name: "iPad (10th gen.)", icon: "device-tablet", dim: "height", cm: 24.86, ar: 179.5 / 248.6, src: W("IPad_(10th_generation)"), note: "248.6 × 179.5 mm" },
  // media
  { id: "cd", name: "Compact disc", icon: "disc", dim: "diameter", cm: 12, ref: true, src: W("Compact_disc"), note: "Diameter 120 mm" },
  { id: "lp", name: "12-inch vinyl LP", icon: "vinyl-record", dim: "diameter", cm: 30.5, src: W("Phonograph_record"), note: "12 in (30.5 cm)" },
  { id: "floppy", name: "3½-inch floppy disk", icon: "floppy-disk", dim: "width", cm: 9, src: W("Floppy_disk"), note: "3.5-inch (90 mm) format" },
  { id: "cassette", name: "Compact cassette", icon: "cassette-tape", dim: "width", cm: 10.2, ar: 10.2 / 6.35, src: W("Cassette_tape"), note: "Shell 4 × 2.5 × 0.5 in (10.2 × 6.35 cm)" },
  // balls
  { id: "golf-ball", name: "Golf ball", icon: "circle", dim: "diameter", cm: 4.27, src: W("Golf_ball"), note: "Rules of Golf: at least 1.680 in (42.67 mm)" },
  { id: "tennis-ball", name: "Tennis ball", icon: "tennis-ball", dim: "diameter", cm: 6.7, ref: true, src: W("Tennis_ball"), note: "ITF: 6.54–6.86 cm (middle 6.7 cm)" },
  { id: "baseball", name: "Baseball", icon: "baseball", dim: "diameter", cm: 7.4, src: W("Baseball_(ball)"), note: "2.86–2.94 in (73–75 mm)" },
  { id: "volleyball", name: "Volleyball", icon: "volleyball", dim: "diameter", cm: 21, src: W("Volleyball_(ball)"), note: "Indoor: 65–67 cm round, so ≈ 21 cm across" },
  { id: "football", name: "Football (size 5)", icon: "soccer-ball", dim: "diameter", cm: 22, ref: true, src: W("Ball_(association_football)"), note: "Diameter 21.6–22.3 cm" },
  { id: "bowling-ball", name: "Bowling ball", icon: "bowling-ball", dim: "diameter", cm: 21.7, src: W("Bowling_ball"), note: "USBC: 21.59–21.83 cm" },
  { id: "basketball", name: "Basketball (size 7)", icon: "basketball", dim: "diameter", cm: 24.2, src: W("Basketball_(ball)"), note: "750–770 mm round, so ≈ 24.2 cm across" },
  // big things
  { id: "tv-65", name: '65" TV screen', icon: "television-simple", dim: "width", cm: 143.9, src: W("Display_size"), note: "A 65 in 16:9 diagonal is 143.9 cm wide" },
  { id: "optimist", name: "Optimist dinghy", icon: "sailboat", dim: "length", cm: 236, src: W("Optimist_(dinghy)"), note: "Length overall 7 ft 9 in (2.36 m)" },
  { id: "golf-8", name: "VW Golf (Mk8)", icon: "car-profile", dim: "length", cm: 428.4, ar: 4284 / 1456, ref: true, src: W("Volkswagen_Golf_Mk8"), note: "Hatchback length 4,284 mm, height 1,456 mm" },
  { id: "container", name: "Shipping container", icon: "box", dim: "height", cm: 259, ar: 6.058 / 2.591, ref: true, src: W("Intermodal_container"), note: "Standard 20 ft box: 8 ft 6 in (2.59 m) high, 6.06 m long" },
  { id: "routemaster", name: "Routemaster bus", icon: "bus", dim: "height", cm: 438, ar: 2.44 / 4.38, src: W("AEC_Routemaster"), note: "Height 14 ft 4½ in (4.38 m), width 8 ft (2.44 m)" },
  { id: "semi", name: "EU semi-trailer truck", icon: "truck-trailer", dim: "length", cm: 1650, ar: 16.5 / 4, src: W("Semi-trailer_truck"), note: "EU limits: 16.5 m long, 4.0 m high" },
  { id: "b737", name: "Boeing 737-800", icon: "airplane", dim: "length", axis: "y", cm: 3947, ref: true, src: W("Boeing_737_Next_Generation"), note: "Length 39.47 m" },
  { id: "a380", name: "Airbus A380", icon: "airplane", dim: "length", axis: "y", cm: 7272, src: W("Airbus_A380"), note: "Overall length 72.72 m" },
  { id: "saturn-v", name: "Saturn V", icon: "rocket", dim: "height", cm: 11100, src: W("Saturn_V"), note: "With Apollo on top: 363 ft (111 m)" },
];
