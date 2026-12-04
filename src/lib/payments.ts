import { createHmac, timingSafeEqual } from "node:crypto";
import type { Payment, Plan } from "@prisma/client";
import { db } from "./db";
import { PLANS, extendPlan } from "./plans";

/**
 * Payment providers share one shape so a new one (Chargily, Stripe) plugs in
 * without touching the billing pages. "Manual" = BaridiMob / CCP transfer that
 * a platform admin approves from /admin.
 */
export type CheckoutResult = { payment: Payment; redirectUrl?: string };

export function chargilyEnabled() {
  return Boolean(process.env.CHARGILY_SECRET_KEY);
}

export function priceFor(plan: Plan, months: number) {
  return PLANS[plan].price * months;
}

export async function startManualPayment(merchantId: string, plan: Plan, months: number, reference: string): Promise<CheckoutResult> {
  const payment = await db.payment.create({
    data: { merchantId, plan, months, amount: priceFor(plan, months), method: "MANUAL", reference },
  });
  return { payment };
}

function chargilyBase() {
  return process.env.CHARGILY_MODE === "live" ? "https://pay.chargily.net/api/v2" : "https://pay.chargily.net/test/api/v2";
}

/** Creates a Chargily Pay v2 checkout (EDAHABIA / CIB). Docs: https://dev.chargily.com/pay-v2/introduction */
export async function startChargilyPayment(merchantId: string, plan: Plan, months: number): Promise<CheckoutResult> {
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const payment = await db.payment.create({
    data: { merchantId, plan, months, amount: priceFor(plan, months), method: "CHARGILY" },
  });
  const res = await fetch(`${chargilyBase()}/checkouts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CHARGILY_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: payment.amount,
      currency: "dzd",
      success_url: `${appUrl}/app/billing?paid=1`,
      failure_url: `${appUrl}/app/billing?failed=1`,
      webhook_endpoint: `${appUrl}/api/payments/chargily`,
      locale: "ar",
      metadata: { paymentId: payment.id },
    }),
  });
  if (!res.ok) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "REJECTED" } });
    throw new Error(`Chargily checkout failed: ${res.status}`);
  }
  const body = (await res.json()) as { id: string; checkout_url: string };
  const updated = await db.payment.update({
    where: { id: payment.id },
    data: { reference: body.id, providerUrl: body.checkout_url },
  });
  return { payment: updated, redirectUrl: body.checkout_url };
}

/** Chargily signs webhooks with hex(HMAC-SHA256(secret key, raw body)) in the "signature" header. */
export function verifyChargilySignature(rawBody: string, signature: string | null, secret = process.env.CHARGILY_SECRET_KEY ?? ""): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Marks a payment paid and extends the merchant's plan. Safe to call twice. */
export async function markPaymentPaid(paymentId: string) {
  return db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { id: paymentId }, include: { merchant: true } });
    if (!payment || payment.status === "PAID") return payment;
    const m = payment.merchant;
    // Same plan: extend from current expiry. Different plan: the new plan starts now.
    const from = m.plan === payment.plan ? m.planExpiresAt : null;
    await tx.merchant.update({
      where: { id: m.id },
      data: { plan: payment.plan, planExpiresAt: extendPlan(from, payment.months) },
    });
    return tx.payment.update({ where: { id: payment.id }, data: { status: "PAID", paidAt: new Date() } });
  });
}

export async function rejectPayment(paymentId: string) {
  return db.payment.updateMany({ where: { id: paymentId, status: "PENDING" }, data: { status: "REJECTED" } });
}
