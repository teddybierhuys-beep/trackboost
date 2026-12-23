import type { Metadata } from "next";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { campaigns } from "@/db/schema";
import { PageHeader, Section } from "@/components/ui/page";
import { requireAdmin } from "@/lib/auth/guards";
import { OWN_RELEASE_PACKAGE } from "@/lib/constants";
import { spotifyConfigured } from "@/lib/spotify";
import { OwnReleaseForm } from "./form";

export const metadata: Metadata = { title: "Own release" };

export default async function OwnReleasePage() {
  const me = await requireAdmin();
  // Start from the choices of the previous own release, so it's usually just paste and go.
  const [last] = await db
    .select({ genre: campaigns.genre, targetCountries: campaigns.targetCountries })
    .from(campaigns)
    .where(and(eq(campaigns.userId, me.id), eq(campaigns.packageName, OWN_RELEASE_PACKAGE)))
    .orderBy(desc(campaigns.createdAt))
    .limit(1);
  return (
    <>
      <PageHeader title="Own release" description="Promote one of your own tracks. No payment and no order: paste the Spotify link and TrackBoost finds fitting curators and writes the emails. You check them and press Send all." />
      <Section>
        <OwnReleaseForm defaultGenre={last?.genre ?? ""} defaultCountries={last?.targetCountries ?? ["NL", "BE", "DE", "GB"]} spotify={spotifyConfigured()} />
      </Section>
    </>
  );
}
