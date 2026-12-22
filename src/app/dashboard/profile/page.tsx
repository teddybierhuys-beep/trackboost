import { eq } from "drizzle-orm";
import { Download } from "lucide-react";
import type { Metadata } from "next";
import { db } from "@/db";
import { artistProfiles, users } from "@/db/schema";
import { buttonClass } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/guards";
import { signOutEverywhere } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { dateTime } from "@/lib/format";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ signedout?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const [[p], [login]] = await Promise.all([
    db.select().from(artistProfiles).where(eq(artistProfiles.userId, user.id)),
    db.select({ at: users.lastLoginAt }).from(users).where(eq(users.id, user.id)),
  ]);
  const profile = {
    artistName: p?.artistName ?? "", country: p?.country ?? "", genre: p?.genre ?? "",
    spotifyUrl: p?.spotifyUrl ?? "", instagramUrl: p?.instagramUrl ?? "", tiktokUrl: p?.tiktokUrl ?? "", bio: p?.bio ?? "",
  };
  return (
    <>
      <PageHeader title="Profile" description="Your artist details help us plan better campaigns. Only you and the TrackBoost team can see them." />
      <div className="grid max-w-3xl gap-6">
        <Section title="Artist profile"><ProfileForm profile={profile} email={user.email} verified={!!user.emailVerifiedAt} /></Section>
        <Section title="Password"><PasswordForm /></Section>
        <Section title="Signed-in devices" description="Used TrackBoost on a shared or lost device? Sign out everywhere except here.">
          {sp.signedout && <p role="status" className="mb-4 rounded-lg border border-success/25 bg-success/10 px-3.5 py-2.5 text-sm text-success">All other devices have been signed out.</p>}
          <form action={signOutEverywhere} className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[13px] text-fg-subtle">Last sign-in: {dateTime(login?.at ?? null)}</span>
            <Button variant="secondary">Sign out all other devices</Button>
          </form>
        </Section>
        <Section title="Your data" description="Download a copy of all personal data we hold about you (GDPR).">
          <a href="/dashboard/profile/export" className={buttonClass("secondary")}><Download className="h-4 w-4" /> Download my data (JSON)</a>
        </Section>
        {user.role === "artist" && (
          <Section title="Delete account" description="Deletes your profile, campaigns and reports permanently. Order records are kept anonymously for tax purposes. This cannot be undone.">
            <DeleteAccountForm />
          </Section>
        )}
      </div>
    </>
  );
}
