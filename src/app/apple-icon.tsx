import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon for iPhone and iPad (the SVG icon isn't used there). */
export default function AppleIcon() {
  const bar = (h: number, o: number) => (
    <div style={{ width: 22, height: h, borderRadius: 11, background: "linear-gradient(0deg,#7552f5,#5aa8ff)", opacity: o }} />
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#16141d", display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 14, paddingBottom: 46 }}>
        {bar(46, 0.55)}
        {bar(80, 0.8)}
        {bar(104, 1)}
      </div>
    ),
    size,
  );
}
