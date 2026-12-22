import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TrackBoost",
    short_name: "TrackBoost",
    description: "Transparent music promotion for independent artists.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#07060a",
    theme_color: "#07060a",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
