import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { campaigns, orders, payments, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { isAdmin } from "@/lib/auth/guards";

/** CSV of all orders for bookkeeping (admin only). Opens in Excel with ";" as separator. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) return new Response("Not found", { status: 404 });
  const rows = await db
    .select({ o: orders, email: users.email, campaign: campaigns.name, campaignRef: campaigns.reference })
    .from(orders)
    .leftJoin(users, eq(users.id, orders.userId))
    .leftJoin(campaigns, eq(campaigns.id, orders.campaignId))
    .orderBy(desc(orders.createdAt));
  const pays = await db.select().from(payments);
  // Quote every value and neutralise spreadsheet formulas (=, +, -, @ at the start).
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const euros = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
  const header = ["Order", "Created", "Paid at", "Customer", "Campaign", "Campaign ID", "Package", "Amount (EUR)", "Refunded (EUR)", "Status", "Provider"];
  const lines = rows.map(({ o, email, campaign, campaignRef }) => {
    const p = pays.filter((x) => x.orderId === o.id);
    const refunded = p.reduce((t, x) => t + x.refundedCents, 0);
    const provider = p.find((x) => x.status === "succeeded")?.provider ?? p[0]?.provider ?? "";
    return [o.reference, o.createdAt.toISOString(), o.paidAt?.toISOString() ?? "", email ?? "deleted account", campaign ?? "", campaignRef ?? "", o.packageName, euros(o.amountCents), euros(refunded), o.status, provider]
      .map(cell)
      .join(";");
  });
  const csv = "\uFEFF" + [header.map(cell).join(";"), ...lines].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="trackboost-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
