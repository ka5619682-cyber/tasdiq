import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { markPaymentPaid, rejectPayment, verifyChargilySignature } from "@/lib/payments";

type ChargilyEvent = { type: string; data: { id: string; metadata?: { paymentId?: string } } };

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyChargilySignature(raw, req.headers.get("signature"))) return NextResponse.json({ error: "bad signature" }, { status: 403 });
  const event = JSON.parse(raw) as ChargilyEvent;
  const payment = await db.payment.findFirst({
    where: { method: "CHARGILY", OR: [{ reference: event.data.id }, { id: event.data.metadata?.paymentId ?? "" }] },
  });
  if (!payment) return NextResponse.json({ ok: true });
  if (event.type === "checkout.paid") await markPaymentPaid(payment.id);
  if (event.type === "checkout.failed" || event.type === "checkout.expired") await rejectPayment(payment.id);
  return NextResponse.json({ ok: true });
}
