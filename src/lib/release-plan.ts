/**
 * A simple release plan from the artist's release date (pure, so it can be unit tested).
 * Advice only, in our own words: nothing here promises streams, placements or results.
 */
export type PlanStep = { date: string | null; title: string; text: string; state: "done" | "now" | "upcoming" };

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const parse = (d: string) => Date.parse(`${d}T12:00:00Z`);

export function isFriday(d: string): boolean {
  return new Date(parse(d)).getUTCDay() === 5;
}

/** The Friday on or after a date (most streaming services refresh new-music lists on Fridays). */
export function nextFriday(d: string): string {
  const t = parse(d);
  const add = (5 - new Date(t).getUTCDay() + 7) % 7;
  return iso(t + add * DAY);
}

export function releasePlan(releaseDate: string, today: string = iso(Date.now())): PlanStep[] {
  const r = parse(releaseDate);
  const now = parse(today);
  const at = (days: number) => iso(r + days * DAY);
  const steps: Omit<PlanStep, "state">[] = [
    { date: at(-28), title: "Deliver the song to your distributor", text: "About four weeks ahead gives you time to pitch it before it comes out." },
    { date: at(-7), title: "Pitch it in Spotify for Artists", text: "Do this at least 7 days before release, so it reaches your followers' Release Radar. Earlier gives the editors more time. Mention the mood, the story and which kind of playlists it fits." },
    { date: at(-3), title: "Prepare your release-day posts", text: "A short video clip, your artwork and the link ready to share. Update your Spotify profile (Artist Pick, banner, bio)." },
    { date: releaseDate, title: "Release day", text: "Share the link everywhere you have fans: socials, newsletter, messages. Ask them to save the song, not just play it." },
    { date: at(3), title: "First three days", text: "Early listening, saves and playlist adds count most. Reply to people who share it, and keep posting short clips." },
    { date: at(28), title: "Look back and plan the next one", text: "Check what worked in your campaign report. A regular release rhythm keeps your audience coming back." },
  ];
  return steps.map((s) => {
    const t = parse(s.date!);
    const state: PlanStep["state"] = t < now - 2 * DAY ? "done" : t <= now + 3 * DAY ? "now" : "upcoming";
    return { ...s, state };
  });
}
