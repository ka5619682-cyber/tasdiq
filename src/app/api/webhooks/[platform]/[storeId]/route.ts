import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { OrderInputError, createOrder, mapShopifyOrder, mapWooOrder, verifyBase64Hmac } from "@/lib/orders";

export async function POST(req: Request, { params }: { params: Promise<{ platform: string; storeId: string }> }) {
  const { platform, storeId } = await params;
  const store = await db.store.findUnique({ where: { id: storeId } });
  if (!store) return NextResponse.json({ error: "unknown store" }, { status: 404 });

  const raw = await req.text();

  if (platform === "woocommerce" && store.platform === "WOOCOMMERCE") {
    // WooCommerce sends a ping with form-encoded "webhook_id=..." when the webhook is saved.
    if (!raw.trim().startsWith("{")) return NextResponse.json({ ok: true });
    if (!verifyBase64Hmac(raw, store.webhookSecret, req.headers.get("x-wc-webhook-signature")))
      return NextResponse.json({ error: "bad signature" }, { status: 401 });
  } else if (platform === "shopify" && store.platform === "SHOPIFY") {
    if (!verifyBase64Hmac(raw, store.webhookSecret, req.headers.get("x-shopify-hmac-sha256")))
      return NextResponse.json({ error: "bad signature" }, { status: 401 });
  } else {
    return NextResponse.json({ error: "platform mismatch" }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  try {
    const input = platform === "woocommerce" ? mapWooOrder(payload as never) : mapShopifyOrder(payload as never);
    const order = await createOrder(store.merchantId, store.id, input);
    return NextResponse.json({ ok: true, id: order.id });
  } catch (e) {
    // 200 so the platform does not retry an order that will never be valid; it is logged for support.
    if (e instanceof OrderInputError) {
      console.warn(`[webhook ${platform}] rejected order for store ${store.id}: ${e.message}`);
      return NextResponse.json({ ok: false, error: e.message });
    }
    throw e;
  }
}
