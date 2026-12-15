import { CalendarRange, Compass, ListMusic, Megaphone, Palette, Sparkles } from "lucide-react";

const ICONS: Record<string, typeof Megaphone> = {
  "social-media-advertising": Megaphone,
  "music-discovery": Compass,
  "playlist-outreach": ListMusic,
  "artist-branding": Palette,
  "release-campaigns": CalendarRange,
};

export function ServiceIcon({ slug, className = "h-5 w-5" }: { slug: string; className?: string }) {
  const Icon = ICONS[slug] ?? Sparkles;
  return <Icon className={className} aria-hidden />;
}
