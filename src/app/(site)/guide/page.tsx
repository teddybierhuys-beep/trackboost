import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { PageIntro } from "@/components/site/page-intro";

export const metadata: Metadata = {
  title: "Release guide",
  description: "A practical, honest plan for releasing a song on Spotify: when to deliver and pitch, why Fridays, what to do in the first days, and how to approach playlist curators.",
  alternates: { canonical: "/guide" },
};

const SECTIONS: { id: string; title: string; points: string[] }[] = [
  {
    id: "before",
    title: "Four weeks before release",
    points: [
      "Deliver the final song and artwork to your distributor. Choosing a release date a few weeks out gives you time for everything below.",
      "Pick a Friday. New-music playlists and most listeners' habits revolve around Fridays.",
      "Write a short story about the song: where it came from, the mood, who it's for. You'll reuse it in every pitch.",
    ],
  },
  {
    id: "pitch",
    title: "Pitch in Spotify for Artists",
    points: [
      "Once the song shows up under Upcoming in Spotify for Artists, pitch it. Do it at least 7 days before release so it lands on your followers' Release Radar; earlier gives the editors more time.",
      "Fill in genre, mood, instruments and the story honestly. Naming the kind of playlists it fits makes the editor's job easier.",
      "An editorial pick is never guaranteed, for anyone. Treat it as a bonus, not the plan.",
    ],
  },
  {
    id: "curators",
    title: "Playlist curators",
    points: [
      "Only approach curators who publicly invite submissions, and never pay for a placement: it breaks Spotify's rules and the listeners usually aren't real.",
      "Relevance beats size. A smaller playlist whose listeners actually love your genre does more than a huge playlist nobody really listens to.",
      "Keep the email short and personal: the playlist's name, why your song fits, one link. Accept a no (or no answer) gracefully.",
    ],
  },
  {
    id: "song",
    title: "Make the first seconds count",
    points: [
      "Many listeners decide within seconds. A short intro, or getting to the voice or hook quickly, helps people stay.",
      "There's no ideal length. Do what serves the song, but cut what you'd skip yourself.",
    ],
  },
  {
    id: "release-day",
    title: "Release day and the first days",
    points: [
      "Share the link everywhere you have fans: socials, newsletter, group chats, link in bio.",
      "Ask fans to save the song and add it to their own playlists. Saves and repeat listens say more than one-off plays.",
      "Post short clips (Reels, TikTok, Shorts) with the song, and repost and thank people who share it.",
      "Refresh your Spotify profile: set the new song as Artist Pick, update your banner and bio.",
    ],
  },
  {
    id: "after",
    title: "After the release",
    points: [
      "Look at where real listeners came from, and do more of what worked.",
      "Register your songs with your local collecting society (for example Buma/Stemra in the Netherlands) so songwriting royalties reach you too.",
      "Keep a steady rhythm of releases. Each new song gives people a reason to come back to the previous ones.",
    ],
  },
];

export default function GuidePage() {
  return (
    <>
      <PageIntro
        eyebrow="Release guide"
        title="How to release a song, step by step"
        text="The plan we follow for every campaign, written for independent artists. Free to use, whether you work with us or not."
      />
      <div className="container-page grid gap-12 py-16 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Guide sections" className="hidden lg:block">
          <ol className="sticky top-24 space-y-2 text-[13px]">
            {SECTIONS.map((s, i) => (
              <li key={s.id}><a href={`#${s.id}`} className="text-fg-muted hover:text-fg">{i + 1}. {s.title}</a></li>
            ))}
          </ol>
        </nav>
        <div className="max-w-2xl space-y-12">
          {SECTIONS.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="text-xl font-semibold text-fg"><span className="text-violet-400">{i + 1}.</span> {s.title}</h2>
              <ul className="mt-4 list-disc space-y-2.5 pl-5 text-[15px] leading-7 text-fg-muted">
                {s.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </section>
          ))}
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6">
            <h2 className="text-lg font-semibold text-fg">Want help with this?</h2>
            <p className="mt-2 text-sm leading-6 text-fg-muted">
              Add your release date when you start a campaign and you get this plan with your own dates. We handle the curator outreach and advertising, and report only verified results. No bots, no paid placements, no guaranteed numbers.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <ButtonLink href="/register">Start a campaign</ButtonLink>
              <ButtonLink href="/services" variant="secondary">See our services</ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
