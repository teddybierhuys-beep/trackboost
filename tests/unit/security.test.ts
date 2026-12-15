import { describe, expect, it } from "vitest";
import { sniff } from "@/lib/files";
import { campaignReference, orderReference, sha256 } from "@/lib/ids";
import { assertKeyAllowed } from "@/lib/payments/stripe";
import { templates } from "@/lib/email/templates";

describe("upload type sniffing", () => {
  it("detects real types from bytes, not names", () => {
    expect(sniff(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("png");
    expect(sniff(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(sniff(Buffer.from("%PDF-1.7\n"))).toBe("pdf");
    expect(sniff(Buffer.from("date,impressions\n2026-01-01,100\n"))).toBe("csv");
    expect(sniff(Buffer.from([0x4d, 0x5a, 0x90, 0x00]))).toBeNull(); // Windows executable
  });
});

describe("references", () => {
  it("generates readable unique-looking IDs", () => {
    expect(campaignReference()).toMatch(/^TB-[2-9A-HJ-NP-Z]{6}$/);
    expect(orderReference()).toMatch(/^ORD-[2-9A-HJ-NP-Z]{8}$/);
    expect(new Set(Array.from({ length: 500 }, campaignReference)).size).toBe(500);
    expect(sha256("x")).toHaveLength(64);
  });
});

describe("Stripe live-key safety switch", () => {
  it("refuses live keys unless explicitly allowed", () => {
    expect(() => assertKeyAllowed("sk_live_abc", false)).toThrow(/LIVE/);
    expect(() => assertKeyAllowed("sk_live_abc", true)).not.toThrow();
    expect(() => assertKeyAllowed("sk_test_abc", false)).not.toThrow();
    expect(() => assertKeyAllowed("pk_test_abc", false)).toThrow();
  });
});

describe("email templates", () => {
  it("escapes user-provided content", () => {
    const e = templates.campaignSubmitted({ campaign: '<script>alert(1)</script>', reference: "TB-AAAAAA", url: "https://x.test/c" });
    expect(e.html).not.toContain("<script>");
    expect(e.html).toContain("&lt;script&gt;");
    expect(e.text).toContain("TB-AAAAAA");
  });
  it("marks test-mode payments", () => {
    expect(templates.paymentConfirmed({ reference: "ORD-1", amount: "€79", packageName: "GROWTH", url: "u", testMode: true }).text).toMatch(/TEST MODE/);
  });
});
