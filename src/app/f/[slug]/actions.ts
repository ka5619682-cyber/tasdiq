"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { OrderInputError, createOrder } from "@/lib/orders";
import { parseWilaya } from "@/lib/wilayas";

export type PublicFormState = { error?: string } | undefined;

export async function submitPublicOrder(_: PublicFormState, form: FormData): Promise<PublicFormState> {
  // Honeypot: bots fill every field, people never see this one.
  if (String(form.get("website") ?? "")) redirect("/");
  const slug = String(form.get("slug"));
  const merchant = await db.merchant.findUnique({ where: { slug }, include: { stores: { where: { platform: "FORM" }, take: 1 } } });
  if (!merchant) return { error: "المتجر غير موجود" };
  const product = await db.product.findFirst({ where: { id: String(form.get("productId") ?? ""), merchantId: merchant.id, active: true } });
  if (!product) return { error: "اختار المنتج" };
  const wilaya = parseWilaya(String(form.get("wilaya") ?? ""));
  if (!wilaya) return { error: "اختار الولاية" };
  try {
    await createOrder(merchant.id, merchant.stores[0]?.id ?? null, {
      customerName: String(form.get("customerName") ?? ""),
      phone: String(form.get("phone") ?? ""),
      wilaya,
      commune: String(form.get("commune") ?? ""),
      address: String(form.get("address") ?? ""),
      deliveryType: form.get("deliveryType") === "DESK" ? "DESK" : "HOME",
      items: [{ name: product.name, qty: Math.min(20, Math.max(1, Number(form.get("qty")) | 0)), price: product.price }],
    });
  } catch (e) {
    if (e instanceof OrderInputError) return { error: e.message.startsWith("phone") ? "رقم الهاتف غير صحيح" : "تأكد من الاسم والمعلومات" };
    throw e;
  }
  redirect(`/f/${slug}/merci`);
}
