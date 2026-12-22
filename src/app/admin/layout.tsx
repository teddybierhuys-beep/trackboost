import { count, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import { db } from "@/db";
import { campaigns, contactMessages } from "@/db/schema";
import { AppShell } from "@/components/app-shell";
import type { NavItem } from "@/components/app-nav";
import { isAdmin, requireStaff } from "@/lib/auth/guards";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · TrackBoost Admin" }, robots: { index: false } };

const STAFF_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "LayoutDashboard", exact: true },
  { href: "/admin/campaigns", label: "Campaigns", icon: "Megaphone" },
  { href: "/admin/artists", label: "Artists", icon: "Users" },
  { href: "/admin/messages", label: "Messages", icon: "Inbox", group: "Inbox" },
];
const ADMIN_NAV: NavItem[] = [
  { href: "/admin/orders", label: "Orders & refunds", icon: "Receipt" },
  { href: "/admin/curators", label: "Curators", icon: "ListMusic" },
  { href: "/admin/emails", label: "Email outbox", icon: "Mail", group: "Inbox" },
  { href: "/admin/packages", label: "Packages", icon: "Package", group: "Settings" },
  { href: "/admin/content", label: "Website content", icon: "PenSquare", group: "Settings" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  // Small counters in the menu: campaigns waiting for review and unread messages.
  const [[review], [unread]] = await Promise.all([
    db.select({ n: count() }).from(campaigns).where(inArray(campaigns.status, ["submitted", "under_review"])),
    db.select({ n: count() }).from(contactMessages).where(eq(contactMessages.status, "new")),
  ]);
  const staffNav = STAFF_NAV.map((i) => (i.href === "/admin/campaigns" ? { ...i, count: review.n } : i.href === "/admin/messages" ? { ...i, count: unread.n } : i));
  const nav = isAdmin(user)
    ? [staffNav[0], staffNav[1], staffNav[2], ADMIN_NAV[0], ADMIN_NAV[1], staffNav[3], ADMIN_NAV[2], ADMIN_NAV[3], ADMIN_NAV[4]]
    : staffNav;
  return (
    <AppShell nav={nav} badge="Admin" user={{ email: user.email, name: user.artistName, roleLabel: user.role === "admin" ? "Administrator" : "Campaign manager" }}>
      {children}
    </AppShell>
  );
}
