import { expect, test } from "@playwright/test";
import Stripe from "stripe";
import { sql } from "./helpers";

const SECRET = "whsec_e2e_dummy_secret";
const stripe = new Stripe("sk_test_e2e_dummy");

function signed(payload: object) {
  const body = JSON.stringify(payload);
  return { body, header: stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET }) };
}

test.describe.serial("Stripe webhook (signature-verified, no network)", () => {
  let orderId = "";
  const session = `cs_test_e2e_${Date.now()}`;

  test.beforeAll(async () => {
    const [u] = await sql`select id from users where role = 'admin' limit 1`;
    const [o] = await sql`insert into orders (reference, user_id, package_name, amount_cents) values (${"ORD-WH" + Date.now().toString().slice(-6)}, ${u.id}, 'GROWTH', 7900) returning id`;
    orderId = o.id;
    await sql`insert into payments (order_id, provider, provider_ref, amount_cents) values (${orderId}, 'stripe', ${session}, 7900)`;
  });

  test("rejects requests without a valid signature", async ({ request }) => {
    expect((await request.post("/api/webhooks/stripe", { data: "{}" })).status()).toBe(400);
    expect((await request.post("/api/webhooks/stripe", { data: "{}", headers: { "stripe-signature": "t=1,v1=bad" } })).status()).toBe(400);
  });

  test("rejects a payment whose amount doesn't match the order", async ({ request }) => {
    const { body, header } = signed({ id: "evt_e2e_wrong_amount", object: "event", type: "checkout.session.completed", data: { object: { id: session, object: "checkout.session", payment_status: "paid", amount_total: 100, payment_intent: "pi_e2e" } } });
    const res = await request.post("/api/webhooks/stripe", { data: body, headers: { "stripe-signature": header, "content-type": "application/json" } });
    expect(res.status()).toBe(500);
    const [o] = await sql`select status from orders where id = ${orderId}`;
    expect(o.status).toBe("pending");
  });

  test("marks the order paid on a valid event, exactly once", async ({ request }) => {
    const event = { id: "evt_e2e_paid", object: "event", type: "checkout.session.completed", data: { object: { id: session, object: "checkout.session", payment_status: "paid", amount_total: 7900, payment_intent: "pi_e2e_123" } } };
    for (let i = 0; i < 2; i++) {
      const { body, header } = signed(event);
      const res = await request.post("/api/webhooks/stripe", { data: body, headers: { "stripe-signature": header, "content-type": "application/json" } });
      expect(res.status()).toBe(200);
      if (i === 1) expect((await res.json()).duplicate).toBe(true);
    }
    const [o] = await sql`select status, paid_at from orders where id = ${orderId}`;
    expect(o.status).toBe("paid");
    expect(o.paid_at).not.toBeNull();
  });

  test("records refunds from charge.refunded", async ({ request }) => {
    const { body, header } = signed({ id: "evt_e2e_refund", object: "event", type: "charge.refunded", data: { object: { id: "ch_e2e", object: "charge", payment_intent: "pi_e2e_123", amount_refunded: 2900 } } });
    const res = await request.post("/api/webhooks/stripe", { data: body, headers: { "stripe-signature": header, "content-type": "application/json" } });
    expect(res.status()).toBe(200);
    const [o] = await sql`select status from orders where id = ${orderId}`;
    expect(o.status).toBe("partially_refunded");
  });
});
