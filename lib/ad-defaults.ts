// Ad shapes and the defaults shown until an admin publishes their own ads.
// (Kept free of server-only imports so the admin ads editor can use it too.)

export type TopbarAd = { text: string; link: string; linkLabel: string };
export type SlideAd = { badge: string; title: string; subtitle: string; image: string; cta: string; link: string };
export type InlineAd = { title: string; text: string; image: string; cta: string; link: string };

export const AD_KEYS = { topbar: "ads.topbar", slides: "ads.slides", inline: "ads.inline" } as const;

const unsplash = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1600&q=70`;

export const DEFAULT_ADS: { topbar: TopbarAd; slides: SlideAd[]; inline: InlineAd[] } = {
  topbar: {
    text: "✈️ Early-bird offer: up to 20% off Dubai & Maldives tours booked this month · 🏡 New land blocks for sale in Kaduwela · 🛠️ Power tools now in stock",
    link: "/travel",
    linkLabel: "View offers",
  },
  slides: [
    {
      badge: "Limited offer",
      title: "Maldives escapes from LKR 189,000",
      subtitle: "4 nights in an overwater villa with flights, transfers and breakfast.",
      image: unsplash("photo-1514282401047-d79a71a590e8"),
      cta: "Book this tour",
      link: "/travel",
    },
    {
      badge: "Vehicles",
      title: "Heavy machines & brand new vehicles",
      subtitle: "Excavators, loaders and vehicles imported to order with full support.",
      image: unsplash("photo-1581094794329-c8112a89af12"),
      cta: "View vehicles",
      link: "/vehicles",
    },
    {
      badge: "Certified gems",
      title: "Natural Ceylon blue sapphires",
      subtitle: "Every stone with lab certificate and full treatment disclosure.",
      image: unsplash("photo-1605100804763-247f67b3557e"),
      cta: "Explore gems",
      link: "/gems",
    },
  ],
  inline: [
    {
      title: "Visa assistance",
      text: "Tourist, work and student visas — we prepare and check every document.",
      image: unsplash("photo-1436491865332-7a61a109cc05"),
      cta: "Get help",
      link: "/contact?division=TRAVEL&subject=Visa%20assistance",
    },
    {
      title: "Land for sale",
      text: "Developed estates with clear deeds, roads and electricity. Easy payment plans.",
      image: unsplash("photo-1600596542815-ffad4c1539a9"),
      cta: "Book a site visit",
      link: "/appointments?division=REAL_ESTATE&subject=Site%20visit",
    },
  ],
};
