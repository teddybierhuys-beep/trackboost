import type { MetadataRoute } from "next";

// Read APP_URL / DEMO_MODE at request time (the demo image sets them only at runtime).
export const dynamic = "force-dynamic";

const PAGES: [string, number][] = [
  ["/", 1], ["/services", 0.8], ["/guide", 0.7], ["/pricing", 0.9], ["/about", 0.6], ["/contact", 0.6],
  ["/register", 0.5], ["/privacy", 0.2], ["/terms", 0.2], ["/cookies", 0.2],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.APP_URL || "http://localhost:3000";
  if (process.env.DEMO_MODE === "true") return [];
  return PAGES.map(([path, priority]) => ({ url: new URL(path, base).toString(), changeFrequency: "monthly", priority }));
}
