import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { deliveryFromEvent, isOptOut, mentionsAdded, nextDelivery, replyText, snippet, verifySvixSignature } from "@/lib/mail-tracking";

const secret = "whsec_" + Buffer.from("test-secret-key-123").toString("base64");
const sign = (id: string, ts: string, body: string) =>
  "v1," + createHmac("sha256", Buffer.from("test-secret-key-123")).update(`${id}.${ts}.${body}`).digest("base64");

describe("Resend webhook", () => {
  it("accepts a valid signature and rejects tampering or old timestamps", () => {
    const body = '{"type":"email.bounced"}';
    const now = 1_800_000_000;
    const ok = { id: "msg_1", timestamp: String(now), signature: `v1,bogus ${sign("msg_1", String(now), body)}` };
    expect(verifySvixSignature(body, ok, secret, now)).toBe(true);
    expect(verifySvixSignature(body + " ", ok, secret, now)).toBe(false);
    expect(verifySvixSignature(body, ok, secret, now + 600)).toBe(false);
    expect(verifySvixSignature(body, { ...ok, signature: null }, secret, now)).toBe(false);
  });
  it("maps events and never downgrades a bounce", () => {
    expect(deliveryFromEvent("email.delivered")).toBe("delivered");
    expect(deliveryFromEvent("email.opened")).toBeNull();
    expect(nextDelivery(null, "delayed")).toBe("delayed");
    expect(nextDelivery("delayed", "delivered")).toBe("delivered");
    expect(nextDelivery("delivered", "delayed")).toBeNull();
    expect(nextDelivery("delivered", "bounced")).toBe("bounced");
    expect(nextDelivery("bounced", "delivered")).toBeNull();
    expect(nextDelivery("delivered", "complained")).toBe("complained");
  });
});

describe("curator replies", () => {
  it("keeps only the new text of a reply", () => {
    const t = "Thanks, added it to the playlist!\n\nOn Mon, 23 Dec 2026 at 10:00, AirSky <info@trackboost.nl> wrote:\n> Hi Sam,\n> ...";
    expect(replyText(t)).toBe("Thanks, added it to the playlist!");
  });
  it("recognises opt-outs", () => {
    expect(isOptOut("Re: stop", "")).toBe(true);
    expect(isOptOut("Re: Submission for X", "Stop\n\nOn ... wrote:")).toBe(true);
    expect(isOptOut("Re: Submission for X", "Please don't stop making music")).toBe(false);
  });
  it("hints at a placement but not when negated", () => {
    expect(mentionsAdded("Love it, just added it to Indie NL")).toBe(true);
    expect(mentionsAdded("Leuk nummer, ik heb hem toegevoegd!")).toBe(true);
    expect(mentionsAdded("Unfortunately I haven't added it, not a fit")).toBe(false);
    expect(mentionsAdded("Thanks for sending")).toBe(false);
    expect(snippet("a ".repeat(300)).length).toBeLessThanOrEqual(280);
  });
});
