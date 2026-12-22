import type { MetadataRoute } from "next";

// Read APP_URL / DEMO_MODE at request time (the demo image sets them only at runtime).
export const dynamic = "force-dynamic";

const PRIVATE = ["/admin", "/dashboard", "/checkout", "/api", "/reset-password", "/verify-email", "/demo-inbox"];

export default function robots(): MetadataRoute.Robots {
  const base = process.env.APP_URL || "http://localhost:3000";
  // The demo must never be indexed, so it doesn't compete with the real site.
  if (process.env.DEMO_MODE === "true") return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: PRIVATE }, sitemap: `${base}/sitemap.xml` };
}
