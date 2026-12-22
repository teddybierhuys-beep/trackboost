import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import type { NavItem } from "@/components/app-nav";
import { requireUser, isStaff } from "@/lib/auth/guards";

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: "LayoutDashboard", exact: true },
  { href: "/dashboard/campaigns", label: "Campaigns", icon: "Megaphone" },
  { href: "/dashboard/orders", label: "Orders & payments", icon: "Receipt" },
  { href: "/dashboard/profile", label: "Profile", icon: "UserRound" },
];

export const metadata: Metadata = { robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  const nav = isStaff(user) ? [...NAV, { href: "/admin", label: "Admin", icon: "ShieldCheck" } as NavItem] : NAV;
  return (
    <AppShell nav={nav} user={{ email: user.email, name: user.artistName, roleLabel: "Artist account" }}>
      {children}
    </AppShell>
  );
}
