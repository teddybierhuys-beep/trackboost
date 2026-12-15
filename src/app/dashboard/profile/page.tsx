import { eq } from "drizzle-orm";
import { Download } from "lucide-react";
import type { Metadata } from "next";
import { db } from "@/db";
import { artistProfiles } from "@/db/schema";
import { buttonClass } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/guards";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const [p] = await db.select().from(artistProfiles).where(eq(artistProfiles.userId, user.id));
  const profile = {
    artistName: p?.artistName ?? "", country: p?.country ?? "", genre: p?.genre ?? "",
    spotifyUrl: p?.spotifyUrl ?? "", instagramUrl: p?.instagramUrl ?? "", tiktokUrl: p?.tiktokUrl ?? "", bio: p?.bio ?? "",
  };
  return (
    <>
      <PageHeader title="Profile" description="Your artist details help us plan better campaigns. Only you and the TrackBoost team can see them." />
      <div className="grid max-w-3xl gap-6">
        <Section title="Artist profile"><ProfileForm profile={profile} email={user.email} /></Section>
        <Section title="Password"><PasswordForm /></Section>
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
