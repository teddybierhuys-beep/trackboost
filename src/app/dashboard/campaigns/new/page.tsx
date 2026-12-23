import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { artistProfiles, campaigns } from "@/db/schema";
import { EmailVerifyBanner } from "@/components/email-verify-banner";
import { PageHeader } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/guards";
import { getActivePackages } from "@/lib/packages";
import { CampaignWizard, type WizardValues } from "./wizard";

export const metadata: Metadata = { title: "New campaign" };

export default async function NewCampaignPage({ searchParams }: { searchParams: Promise<{ package?: string; draft?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const pkgs = await getActivePackages();
  const [profile] = await db.select().from(artistProfiles).where(eq(artistProfiles.userId, user.id));

  let initial: WizardValues = {
    packageId: pkgs.find((p) => p.slug === sp.package)?.id ?? pkgs.find((p) => p.isHighlighted)?.id ?? pkgs[0]?.id ?? "",
    name: "",
    artistName: profile?.artistName ?? "",
    spotifyTrackUrl: "",
    genre: profile?.genre ?? "",
    targetCountries: profile?.country ? [profile.country] : [],
    audienceDescription: "",
    goals: "",
    releaseDate: "",
  };
  let draftId: string | undefined;
  let hasArtwork = false;

  if (sp.draft) {
    const [d] = /^[0-9a-f-]{36}$/i.test(sp.draft)
      ? await db.select().from(campaigns).where(and(eq(campaigns.id, sp.draft), eq(campaigns.userId, user.id), eq(campaigns.status, "draft")))
      : [];
    if (!d) notFound();
    draftId = d.id;
    hasArtwork = !!d.artworkFileId;
    initial = {
      packageId: pkgs.some((p) => p.id === d.packageId) ? d.packageId! : initial.packageId,
      name: d.name, artistName: d.artistName, spotifyTrackUrl: d.spotifyTrackUrl, genre: d.genre,
      targetCountries: d.targetCountries, audienceDescription: d.audienceDescription, goals: d.goals, releaseDate: d.releaseDate ?? "",
    };
  }

  return (
    <>
      <PageHeader title={draftId ? "Continue your draft" : "New campaign"} description="Tell us about your release. It takes about five minutes." />
      <EmailVerifyBanner verified={!!user.emailVerifiedAt} email={user.email} />
      {pkgs.length === 0 ? (
        <p className="text-sm text-fg-muted">No packages are available right now. Please check back soon.</p>
      ) : (
        <CampaignWizard
          packages={pkgs.map(({ id, slug, name, priceCents, currency, tagline, features, adSpendIncluded, adSpendNote, isHighlighted, kind }) => ({ id, slug, name, priceCents, currency, tagline, features, adSpendIncluded, adSpendNote, isHighlighted, kind }))}
          initial={initial}
          draftId={draftId}
          hasArtwork={hasArtwork}
          emailVerified={!!user.emailVerifiedAt}
        />
      )}
    </>
  );
}
