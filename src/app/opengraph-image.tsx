import { ImageResponse } from "next/og";

export const alt = "TrackBoost — professional music promotion for independent artists";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Preview image shown when a TrackBoost link is shared (WhatsApp, Instagram, LinkedIn…). */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "linear-gradient(135deg, #07060a 0%, #1a1030 60%, #2a1a5e 100%)", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 56 }}>
            <div style={{ width: 12, height: 24, borderRadius: 6, background: "#7c5cff" }} />
            <div style={{ width: 12, height: 40, borderRadius: 6, background: "#7c5cff" }} />
            <div style={{ width: 12, height: 56, borderRadius: 6, background: "#5b8cff" }} />
          </div>
          <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>TrackBoost</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Your music deserves to be discovered.</div>
          <div style={{ fontSize: 32, color: "#c9c4d6" }}>Transparent music promotion for independent artists. Real listeners, no bots, no fake streams.</div>
        </div>
      </div>
    ),
    size,
  );
}
