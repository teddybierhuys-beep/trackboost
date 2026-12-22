/**
 * Transactional email templates. Each returns subject + HTML + plain text.
 * Keep the HTML simple (tables, inline styles) so it renders in every client.
 */
import { COMPANY, companyAddress } from "@/lib/company";

export type EmailContent = { subject: string; html: string; text: string };

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const FOOTER = `${COMPANY.tradeName} is a trade name of ${COMPANY.legalName}, ${companyAddress}. KvK ${COMPANY.kvk}. Questions? ${COMPANY.email}`;

/** Extra explanation per status, so the artist knows what happens next. */
const STATUS_EXPLAINED: Record<string, string> = {
  "Under review": "A campaign manager is listening to your track and reading your goals. You'll get another email with the decision.",
  "In progress": "Your campaign is running. Updates and verified results appear in your dashboard as they come in.",
  Rejected: "If you paid for this campaign, your service fee is refunded in full. Reply to this email if you have questions.",
};

function layout(title: string, paragraphs: string[], cta?: { label: string; url: string }): EmailContent & { subject: string } {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;line-height:1.6;color:#d6d3df">${esc(p)}</p>`).join("");
  const button = cta
    ? `<p style="margin:24px 0"><a href="${esc(cta.url)}" style="display:inline-block;background:#7c5cff;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600">${esc(cta.label)}</a></p>
       <p style="margin:0 0 16px;font-size:12px;color:#8e8a9c">Or paste this link into your browser:<br>${esc(cta.url)}</p>`
    : "";
  // Preheader: the grey preview line in inbox lists. Hidden in the email itself.
  const preheader = `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(paragraphs[0] ?? title)}</div>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${esc(title)}</title></head><body style="margin:0;background:#0b0a10;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">${preheader}
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0b0a10;padding:32px 12px"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#14121b;border:1px solid #26232f;border-radius:14px;padding:32px">
<tr><td>
<p style="margin:0 0 24px;font-weight:700;font-size:18px;color:#fff;letter-spacing:-0.02em">TrackBoost</p>
<h1 style="margin:0 0 16px;font-size:22px;color:#fff;letter-spacing:-0.02em">${esc(title)}</h1>
${body}${button}
<p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#6f6b7d">TrackBoost — professional music promotion. No bots, no fake streams, no paid placements.<br>${esc(FOOTER)}</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = [title, "", ...paragraphs, ...(cta ? ["", `${cta.label}: ${cta.url}`] : []), "", "— TrackBoost", FOOTER].join("\n");
  return { subject: title, html, text };
}

export const templates = {
  welcome: (p: { name: string; dashboardUrl: string }) =>
    layout(`Welcome to TrackBoost, ${p.name}`, [
      "Your account is ready. From your dashboard you can create a campaign, follow its progress and read your reports.",
      "Please confirm your email address with the separate verification email we just sent you.",
      "Next step: start your first campaign. It takes about five minutes, and we review every submission personally before anything is charged for advertising.",
    ], { label: "Go to your dashboard", url: p.dashboardUrl }),

  verifyEmail: (p: { url: string }) =>
    layout("Confirm your email address", [
      "Please confirm that this email address belongs to you. The link is valid for 48 hours. If it has expired, you can request a new one from your dashboard.",
      "If you didn't create a TrackBoost account, you can ignore this email.",
    ], { label: "Confirm email address", url: p.url }),

  passwordReset: (p: { url: string }) =>
    layout("Reset your password", [
      "We received a request to reset your TrackBoost password. The link is valid for 1 hour and can be used once. After you choose a new password, you'll be signed out on all devices.",
      "If you didn't ask for this, you can ignore this email. Your password stays the same.",
    ], { label: "Choose a new password", url: p.url }),

  passwordChanged: (p: { url: string }) =>
    layout("Your password was changed", [
      "The password of your TrackBoost account was just changed, and other devices were signed out.",
      "Was this you? Then you don't need to do anything. If not, reset your password right away and contact us.",
    ], { label: "Reset my password", url: p.url }),

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  accountDeleted: (_p: Record<string, never>) =>
    layout("Your account has been deleted", [
      "As you requested, your TrackBoost account, profile, campaigns and reports have been permanently deleted.",
      "Order records are kept without your personal details, because the law requires us to keep them for bookkeeping.",
      "Thank you for trying TrackBoost. You're always welcome back.",
    ]),

  campaignSubmitted: (p: { campaign: string; reference: string; url: string }) =>
    layout(`Campaign received: ${p.campaign} (${p.reference})`, [
      `Thanks! We've received your campaign "${p.campaign}" (ID ${p.reference}).`,
      "Our team will review it, usually within two working days. You'll get an email when the status changes.",
    ], { label: "View campaign", url: p.url }),

  campaignApproved: (p: { campaign: string; reference: string; url: string }) =>
    layout(`Your campaign is approved: ${p.campaign}`, [
      `Good news: campaign ${p.reference} has been approved.`,
      "Your campaign manager will confirm the start date and keep you updated in your dashboard.",
    ], { label: "View campaign", url: p.url }),

  campaignStatus: (p: { campaign: string; reference: string; status: string; url: string; note?: string }) =>
    layout(`Campaign update: ${p.status}`, [
      `The status of campaign "${p.campaign}" (${p.reference}) is now: ${p.status}.`,
      ...(p.note ? [p.note] : []),
      ...(STATUS_EXPLAINED[p.status] ? [STATUS_EXPLAINED[p.status]] : []),
    ], { label: "View campaign", url: p.url }),

  campaignCompleted: (p: { campaign: string; reference: string; url: string }) =>
    layout(`Campaign completed: ${p.campaign}`, [
      `Campaign ${p.reference} has finished. Your final report and verified results are available in your dashboard.`,
      "Thank you for working with TrackBoost. We'd love to hear how it went: just reply to this email with your feedback.",
    ], { label: "See your results", url: p.url }),

  campaignUpdate: (p: { campaign: string; reference: string; body: string; hasFile: boolean; url: string }) =>
    layout(`New update for ${p.campaign}`, [
      `Your campaign manager posted ${p.hasFile ? "a report" : "an update"} for campaign ${p.reference}:`,
      p.body.length > 600 ? `${p.body.slice(0, 600)}…` : p.body,
      ...(p.hasFile ? ["The attached file is available in your dashboard."] : []),
    ], { label: "Open your campaign", url: p.url }),

  staffNewPayment: (p: { campaign: string; reference: string; artist: string; amount: string; url: string }) =>
    layout(`New paid campaign: ${p.campaign}`, [
      `${p.artist} paid ${p.amount} for campaign ${p.reference}. It is waiting for review.`,
    ], { label: "Review campaign", url: p.url }),

  staffContactMessage: (p: { name: string; email: string; subject: string; message: string; url: string }) =>
    layout(`Contact form: ${p.subject}`, [
      `From ${p.name} (${p.email}):`,
      p.message,
      "You can reply to this email directly to answer them.",
    ], { label: "Open messages", url: p.url }),

  paymentConfirmed: (p: { reference: string; amount: string; packageName: string; url: string; testMode: boolean; campaign?: string }) =>
    layout("Payment confirmed", [
      `We received your payment of ${p.amount} for the ${p.packageName} package (order ${p.reference})${p.campaign ? ` for your campaign "${p.campaign}"` : ""}.`,
      "Next: a campaign manager reviews your track, usually within two working days. You'll get an email with the decision.",
      ...(p.testMode ? ["This was a TEST MODE payment. No real money was charged."] : []),
      "This amount is our service fee. Any advertising budget is agreed and reported separately.",
    ], { label: "View order history", url: p.url }),
} satisfies Record<string, (p: never) => EmailContent>;

export type TemplateName = keyof typeof templates;
