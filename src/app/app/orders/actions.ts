"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { OrderStatus } from "@prisma/client";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { OPEN_STATUSES, OrderInputError, createOrder } from "@/lib/orders";
import { monthlyUsage } from "@/lib/usage";
import { parseWilaya } from "@/lib/wilayas";

const CONFIRMER_STATUSES: OrderStatus[] = ["NO_ANSWER", "POSTPONED", "CONFIRMED", "CANCELLED"];
const OWNER_STATUSES: OrderStatus[] = [...CONFIRMER_STATUSES, "NEW", "SHIPPED", "DELIVERED", "RETURNED"];

async function loadOrder(orderId: string) {
  const ctx = await requireMember();
  const order = await db.order.findFirst({ where: { id: orderId, merchantId: ctx.merchant.id } });
  if (!order) redirect("/app/orders");
  return { ...ctx, order };
}

async function assertQuota(merchantId: string, plan: Parameters<typeof monthlyUsage>[1]) {
  const usage = await monthlyUsage(merchantId, plan);
  if (usage.over) redirect("/app/billing?error=quota");
}

/** Gives the caller the next order to call and opens it. */
export async function takeNextOrder() {
  const { merchant, user, plan } = await requireMember();
  await assertQuota(merchant.id, plan);
  const now = new Date();
  const order = await db.order.findFirst({
    where: {
      merchantId: merchant.id,
      status: { in: OPEN_STATUSES },
      OR: [{ assignedToId: null }, { assignedToId: user.id }],
      AND: [{ OR: [{ callbackAt: null }, { callbackAt: { lte: now } }] }],
    },
    orderBy: [{ attempts: "asc" }, { createdAt: "asc" }],
  });
  if (!order) redirect("/app/orders?empty=1");
  await db.order.update({ where: { id: order.id }, data: { assignedToId: user.id } });
  redirect(`/app/orders/${order.id}`);
}

export async function setStatus(form: FormData) {
  const orderId = String(form.get("orderId"));
  const status = String(form.get("status")) as OrderStatus;
  const note = String(form.get("note") ?? "").slice(0, 500);
  const next = form.get("next") === "1";
  const { order, user, isOwner, merchant, plan } = await loadOrder(orderId);
  const allowed = isOwner ? OWNER_STATUSES : CONFIRMER_STATUSES;
  if (!allowed.includes(status)) redirect(`/app/orders/${orderId}?error=status`);
  await assertQuota(merchant.id, plan);

  let callbackAt: Date | null = null;
  if (status === "POSTPONED") {
    const raw = String(form.get("callbackAt") ?? "");
    callbackAt = raw ? new Date(raw) : new Date(Date.now() + 2 * 60 * 60 * 1000);
    if (Number.isNaN(callbackAt.getTime())) callbackAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
  }

  await db.order.update({
    where: { id: order.id },
    data: {
      status,
      callbackAt,
      attempts: status === "NO_ANSWER" ? { increment: 1 } : undefined,
      confirmedAt: status === "CONFIRMED" ? new Date() : undefined,
      // Release the order so another confirmer can take it later.
      assignedToId: OPEN_STATUSES.includes(status) ? null : order.assignedToId ?? user.id,
      events: { create: { userId: user.id, status, note } },
    },
  });
  revalidatePath("/app");
  if (next) await takeNextOrder();
  redirect(`/app/orders/${order.id}?ok=1`);
}

export async function updateOrderDetails(form: FormData) {
  const orderId = String(form.get("orderId"));
  const { order, user } = await loadOrder(orderId);
  const wilaya = parseWilaya(String(form.get("wilaya") ?? "")) ?? order.wilaya;
  await db.order.update({
    where: { id: order.id },
    data: {
      customerName: String(form.get("customerName") ?? order.customerName).slice(0, 120) || order.customerName,
      wilaya,
      commune: String(form.get("commune") ?? "").slice(0, 120),
      address: String(form.get("address") ?? "").slice(0, 300),
      deliveryType: form.get("deliveryType") === "DESK" ? "DESK" : "HOME",
      events: { create: { userId: user.id, note: "عُدّلت معلومات التوصيل" } },
    },
  });
  redirect(`/app/orders/${order.id}?ok=1`);
}

export async function toggleBlacklist(form: FormData) {
  const orderId = String(form.get("orderId"));
  const { order, merchant, user } = await loadOrder(orderId);
  const key = { phoneHash_merchantId: { phoneHash: order.phoneHash, merchantId: merchant.id } };
  const existing = await db.blacklistEntry.findUnique({ where: key });
  if (existing) {
    await db.blacklistEntry.delete({ where: key });
  } else {
    await db.blacklistEntry.create({
      data: { phoneHash: order.phoneHash, merchantId: merchant.id, reason: String(form.get("reason") ?? "").slice(0, 200) },
    });
  }
  await db.orderEvent.create({
    data: { orderId: order.id, userId: user.id, note: existing ? "نُحّي من القائمة السوداء" : "أُضيف للقائمة السوداء" },
  });
  redirect(`/app/orders/${order.id}?ok=1`);
}

export type NewOrderState = { error?: string } | undefined;

export async function createManualOrder(_: NewOrderState, form: FormData): Promise<NewOrderState> {
  const { merchant } = await requireMember();
  let id: string;
  try {
    const order = await createOrder(merchant.id, null, {
      customerName: String(form.get("customerName") ?? ""),
      phone: String(form.get("phone") ?? ""),
      wilaya: parseWilaya(String(form.get("wilaya") ?? "")) ?? 0,
      commune: String(form.get("commune") ?? ""),
      address: String(form.get("address") ?? ""),
      deliveryType: form.get("deliveryType") === "DESK" ? "DESK" : "HOME",
      items: [
        {
          name: String(form.get("product") ?? "").trim() || "منتج",
          qty: Math.max(1, Number(form.get("qty") ?? 1) | 0),
          price: Math.max(0, Number(form.get("price") ?? 0) | 0),
        },
      ],
      shippingFee: Math.max(0, Number(form.get("shippingFee") ?? 0) | 0),
      note: String(form.get("note") ?? ""),
    });
    id = order.id;
  } catch (e) {
    if (e instanceof OrderInputError) return { error: e.message.includes("phone") ? "رقم الهاتف غير صحيح" : "تأكد من المعلومات" };
    throw e;
  }
  redirect(`/app/orders/${id}`);
}
