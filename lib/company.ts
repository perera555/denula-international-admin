// Company structure (Denula International (Pvt) Ltd) - used by the nav,
// home page, footer, enquiry and appointment forms.

export const COMPANY = {
  name: "Denula International (Pvt) Ltd",
  address: "147/B Welivita, Kaduwela, Sri Lanka",
  directors: [
    { name: "Lasantha Mahadurage", title: "Director" },
    { name: "Anjalee Hemalini Perera", title: "Directress" },
  ],
};

// `division` is the backend Division enum value used for enquiries and appointments.
export const DIVISIONS = [
  {
    slug: "vehicles",
    href: "/vehicles",
    division: "VEHICLES",
    icon: "🚜",
    title: "Vehicles & Heavy Machinery",
    short: "Vehicles",
    text: "Brand new and used vehicles, genuine spare parts and heavy machines.",
    services: ["Brand new vehicles", "Used vehicles", "Spare parts", "Heavy machines"],
    tint: "from-amber-100 to-white",
  },
  {
    slug: "gems",
    href: "/gems",
    division: "GEMS",
    icon: "💎",
    title: "Gems & Jewellery",
    short: "Gems",
    text: "From our own gem mining to dealing, export and import of fine stones.",
    services: ["Gem mining", "Gem dealing", "Gem export", "Gem import"],
    tint: "from-blue-100 to-white",
  },
  {
    slug: "travel",
    href: "/travel",
    division: "TRAVEL",
    icon: "✈️",
    title: "Travels",
    short: "Travels",
    text: "Visas, air tickets, outbound tours abroad and inbound tours of Sri Lanka.",
    services: ["Visa", "Air tickets", "Outbound tours", "Inbound tours"],
    tint: "from-sky-100 to-white",
  },
  {
    slug: "real-estate",
    href: "/real-estate",
    division: "REAL_ESTATE",
    icon: "🏡",
    title: "Real Estate",
    short: "Real Estate",
    text: "We develop land and sell estates with clear title and full support.",
    services: ["Develop estates", "Sell estates"],
    tint: "from-emerald-100 to-white",
  },
  {
    slug: "construction",
    href: "/construction",
    division: "CONSTRUCTION",
    icon: "🏗️",
    title: "Road & Building Construction",
    short: "Construction",
    text: "Registered government contractor for road and building construction.",
    services: ["Government contractor", "Road construction", "Building construction"],
    tint: "from-orange-100 to-white",
  },
  {
    slug: "import",
    href: "/import",
    division: "IMPORT",
    icon: "🛠️",
    title: "Import",
    short: "Import",
    text: "Power and hand tools, spare parts and electrical items imported direct.",
    services: ["Power & hand tools", "Spare parts", "Electrical items"],
    tint: "from-indigo-100 to-white",
  },
] as const;

export type DivisionInfo = (typeof DIVISIONS)[number];

export function divisionBySlug(slug: string): DivisionInfo {
  return DIVISIONS.find((d) => d.slug == slug)!;
}
