import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { DeliveryType, OrderStatus, Prisma } from "@prisma/client";
import { db } from "./db";
import { hashPhone, normalizePhone } from "./phone";
import { parseWilaya } from "./wilayas";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  NEW: "جديدة",
  NO_ANSWER: "ما ردّش",
  POSTPONED: "مؤجلة",
  CONFIRMED: "مؤكدة",
  CANCELLED: "ملغاة",
  SHIPPED: "مُرسلة",
  DELIVERED: "مُسلّمة",
  RETURNED: "مرتجعة",
};

/** Orders a confirmer still has to call. */
export const OPEN_STATUSES: OrderStatus[] = ["NEW", "NO_ANSWER", "POSTPONED"];

export const itemSchema = z.object({
  name: z.string().min(1).max(200),
  qty: z.number().int().min(1).max(1000),
  price: z.number().int().min(0),
});

export type OrderItem = z.infer<typeof itemSchema>;

export const incomingOrderSchema = z.object({
  externalId: z.string().max(100).optional(),
  customerName: z.string().trim().min(2).max(120),
  phone: z.string().min(9).max(20),
  /** 0 = unknown, to be fixed by the confirmer */
  wilaya: z.number().int().min(0).max(58),
  commune: z.string().trim().max(120).default(""),
  address: z.string().trim().max(300).default(""),
  deliveryType: z.enum(["HOME", "DESK"]).default("HOME"),
  items: z.array(itemSchema).min(1).max(50),
  shippingFee: z.number().int().min(0).default(0),
  note: z.string().max(1000).default(""),
});

export type IncomingOrder = z.input<typeof incomingOrderSchema>;

export class OrderInputError extends Error {}

/**
 * Creates an order for a merchant. Idempotent per (storeId, externalId):
 * a webhook retried by WooCommerce or Shopify returns the existing order.
 */
export async function createOrder(merchantId: string, storeId: string | null, input: IncomingOrder) {
  const parsed = incomingOrderSchema.safeParse(input);
  if (!parsed.success) throw new OrderInputError(parsed.error.issues.map((i) => i.path.join(".") + ": " + i.message).join("; "));
  const o = parsed.data;
  const phone = normalizePhone(o.phone);
  if (!phone) throw new OrderInputError("phone: invalid Algerian number");

  if (storeId && o.externalId) {
    const existing = await db.order.findUnique({ where: { storeId_externalId: { storeId, externalId: o.externalId } } });
    if (existing) return existing;
  }

  const total = o.items.reduce((s, i) => s + i.qty * i.price, 0);
  return db.order.create({
    data: {
      merchantId,
      storeId,
      externalId: o.externalId,
      customerName: o.customerName,
      phone,
      phoneHash: hashPhone(phone),
      wilaya: o.wilaya,
      commune: o.commune,
      address: o.address,
      deliveryType: o.deliveryType as DeliveryType,
      items: o.items as unknown as Prisma.InputJsonValue,
      total,
      shippingFee: o.shippingFee,
      note: o.note,
      events: { create: { status: "NEW", note: storeId ? "وصلت من المتجر" : "أُضيفت يدوياً" } },
    },
  });
}

// ---------- Webhook signatures ----------

/** WooCommerce and Shopify both sign the raw body with base64(HMAC-SHA256(secret, body)). */
export function verifyBase64Hmac(rawBody: string, secret: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

const toInt = (v: unknown) => Math.round(Number(v ?? 0)) || 0;

// ---------- WooCommerce ----------

type WooAddress = { first_name?: string; last_name?: string; phone?: string; address_1?: string; address_2?: string; city?: string; state?: string };
type WooOrder = {
  id: number | string;
  billing?: WooAddress;
  shipping?: WooAddress;
  line_items?: { name: string; quantity: number; price: number | string; total?: string }[];
  shipping_total?: string;
  customer_note?: string;
};

export function mapWooOrder(p: WooOrder): IncomingOrder {
  const b = p.billing ?? {};
  const s = p.shipping ?? {};
  const pick = (k: keyof WooAddress) => (s[k] && String(s[k]).trim()) || (b[k] && String(b[k]).trim()) || "";
  const name = [pick("first_name"), pick("last_name")].filter(Boolean).join(" ");
  return {
    externalId: String(p.id),
    customerName: name || "زبون",
    phone: b.phone || s.phone || "",
    wilaya: parseWilaya(pick("state")) ?? parseWilaya(pick("city")) ?? 0,
    commune: pick("city"),
    address: [pick("address_1"), pick("address_2")].filter(Boolean).join(", "),
    items: (p.line_items ?? []).map((li) => ({ name: li.name, qty: toInt(li.quantity) || 1, price: toInt(li.price) })),
    shippingFee: toInt(p.shipping_total),
    note: p.customer_note ?? "",
  };
}

// ---------- Shopify ----------

type ShopifyAddress = { first_name?: string; last_name?: string; phone?: string; address1?: string; address2?: string; city?: string; province?: string; province_code?: string };
type ShopifyOrder = {
  id: number | string;
  phone?: string | null;
  note?: string | null;
  customer?: { first_name?: string; last_name?: string; phone?: string | null } | null;
  shipping_address?: ShopifyAddress | null;
  billing_address?: ShopifyAddress | null;
  line_items?: { title: string; quantity: number; price: string }[];
  total_shipping_price_set?: { shop_money?: { amount?: string } };
};

export function mapShopifyOrder(p: ShopifyOrder): IncomingOrder {
  const a = p.shipping_address ?? p.billing_address ?? {};
  const name = [a.first_name ?? p.customer?.first_name, a.last_name ?? p.customer?.last_name].filter(Boolean).join(" ");
  return {
    externalId: String(p.id),
    customerName: name || "زبون",
    phone: a.phone || p.phone || p.customer?.phone || "",
    wilaya: parseWilaya(a.province_code) ?? parseWilaya(a.province) ?? parseWilaya(a.city) ?? 0,
    commune: a.city ?? "",
    address: [a.address1, a.address2].filter(Boolean).join(", "),
    items: (p.line_items ?? []).map((li) => ({ name: li.title, qty: toInt(li.quantity) || 1, price: toInt(li.price) })),
    shippingFee: toInt(p.total_shipping_price_set?.shop_money?.amount),
    note: p.note ?? "",
  };
}
