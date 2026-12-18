import type { Metadata } from "next";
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
  const nav = isAdmin(user)
    ? [STAFF_NAV[0], STAFF_NAV[1], STAFF_NAV[2], ADMIN_NAV[0], ADMIN_NAV[1], STAFF_NAV[3], ADMIN_NAV[2], ADMIN_NAV[3], ADMIN_NAV[4]]
    : STAFF_NAV;
  return (
    <AppShell nav={nav} badge="Admin" user={{ email: user.email, name: user.artistName, roleLabel: user.role === "admin" ? "Administrator" : "Campaign manager" }}>
      {children}
    </AppShell>
  );
}
