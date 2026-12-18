/**
 * Transactional email templates. Each returns subject + HTML + plain text.
 * Keep the HTML simple (tables, inline styles) so it renders in every client.
 */
export type EmailContent = { subject: string; html: string; text: string };

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, paragraphs: string[], cta?: { label: string; url: string }): EmailContent & { subject: string } {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;line-height:1.6;color:#d6d3df">${esc(p)}</p>`).join("");
  const button = cta
    ? `<p style="margin:24px 0"><a href="${esc(cta.url)}" style="display:inline-block;background:#7c5cff;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600">${esc(cta.label)}</a></p>
       <p style="margin:0 0 16px;font-size:12px;color:#8e8a9c">Or paste this link into your browser:<br>${esc(cta.url)}</p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#0b0a10;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0b0a10;padding:32px 12px"><tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#14121b;border:1px solid #26232f;border-radius:14px;padding:32px">
<tr><td>
<p style="margin:0 0 24px;font-weight:700;font-size:18px;color:#fff;letter-spacing:-0.02em">TrackBoost</p>
<h1 style="margin:0 0 16px;font-size:22px;color:#fff;letter-spacing:-0.02em">${esc(title)}</h1>
${body}${button}
<p style="margin:24px 0 0;font-size:12px;color:#6f6b7d">TrackBoost — professional music promotion. No bots, no fake streams, no paid placements.</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = [title, "", ...paragraphs, ...(cta ? ["", `${cta.label}: ${cta.url}`] : []), "", "— TrackBoost"].join("\n");
  return { subject: title, html, text };
}

export const templates = {
  welcome: (p: { name: string; dashboardUrl: string }) =>
    layout(`Welcome to TrackBoost, ${p.name}`, [
      "Your account is ready. From your dashboard you can create a campaign, follow its progress and read your reports.",
      "Please confirm your email address with the separate verification email we just sent you.",
    ], { label: "Go to your dashboard", url: p.dashboardUrl }),

  verifyEmail: (p: { url: string }) =>
    layout("Confirm your email address", [
      "Please confirm that this email address belongs to you. The link is valid for 48 hours.",
      "If you didn't create a TrackBoost account, you can ignore this email.",
    ], { label: "Confirm email address", url: p.url }),

  passwordReset: (p: { url: string }) =>
    layout("Reset your password", [
      "We received a request to reset your TrackBoost password. The link is valid for 1 hour and can be used once.",
      "If you didn't ask for this, you can ignore this email. Your password stays the same.",
    ], { label: "Choose a new password", url: p.url }),

  campaignSubmitted: (p: { campaign: string; reference: string; url: string }) =>
    layout(`Campaign received: ${p.campaign}`, [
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
    ], { label: "View campaign", url: p.url }),

  campaignCompleted: (p: { campaign: string; reference: string; url: string }) =>
    layout(`Campaign completed: ${p.campaign}`, [
      `Campaign ${p.reference} has finished. Your final report and verified results are available in your dashboard.`,
      "Thank you for working with TrackBoost.",
    ], { label: "See your results", url: p.url }),

  paymentConfirmed: (p: { reference: string; amount: string; packageName: string; url: string; testMode: boolean }) =>
    layout("Payment confirmed", [
      `We received your payment of ${p.amount} for the ${p.packageName} package (order ${p.reference}).`,
      ...(p.testMode ? ["This was a TEST MODE payment. No real money was charged."] : []),
      "This amount is our service fee. Any advertising budget is agreed and reported separately.",
    ], { label: "View order history", url: p.url }),
} satisfies Record<string, (p: never) => EmailContent>;

export type TemplateName = keyof typeof templates;
