"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { Plan, StorePlatform } from "@prisma/client";
import { hashPassword, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { chargilyEnabled, startChargilyPayment, startManualPayment } from "@/lib/payments";

// ---------- Products ----------

export async function addProduct(form: FormData) {
  const { merchant } = await requireOwner();
  const name = String(form.get("name") ?? "").trim().slice(0, 200);
  const price = Math.max(0, Number(form.get("price")) | 0);
  if (!name) redirect("/app/products?error=1");
  await db.product.create({ data: { merchantId: merchant.id, name, price } });
  revalidatePath("/app/products");
}

export async function toggleProduct(form: FormData) {
  const { merchant } = await requireOwner();
  const id = String(form.get("id"));
  const p = await db.product.findFirst({ where: { id, merchantId: merchant.id } });
  if (p) await db.product.update({ where: { id }, data: { active: !p.active } });
  revalidatePath("/app/products");
}

// ---------- Stores ----------

export async function addStore(form: FormData) {
  const { merchant, plan } = await requireOwner();
  const platform = String(form.get("platform")) as StorePlatform;
  if (!["WOOCOMMERCE", "SHOPIFY", "FORM"].includes(platform)) redirect("/app/stores?error=platform");
  // The built-in order form is free and does not count toward the plan.
  const count = await db.store.count({ where: { merchantId: merchant.id, platform: { not: "FORM" } } });
  if (count >= PLANS[plan].stores) redirect("/app/stores?error=limit");
  // Shopify signs webhooks with the app's secret, which the merchant pastes here.
  const pasted = String(form.get("secret") ?? "").trim();
  await db.store.create({
    data: {
      merchantId: merchant.id,
      name: String(form.get("name") ?? "").trim().slice(0, 100) || platform,
      platform,
      webhookSecret: platform === "SHOPIFY" && pasted ? pasted : randomBytes(24).toString("hex"),
    },
  });
  redirect("/app/stores?ok=1");
}

export async function deleteStore(form: FormData) {
  const { merchant } = await requireOwner();
  await db.store.deleteMany({ where: { id: String(form.get("id")), merchantId: merchant.id } });
  redirect("/app/stores?ok=1");
}

// ---------- Team ----------

export async function addConfirmer(form: FormData) {
  const { merchant, plan } = await requireOwner();
  const seats = await db.membership.count({ where: { merchantId: merchant.id, role: "CONFIRMER" } });
  if (seats >= PLANS[plan].seats) redirect("/app/team?error=limit");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim().slice(0, 100);
  if (!email.includes("@") || !name) redirect("/app/team?error=input");
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) redirect("/app/team?error=exists");
  const tempPassword = randomBytes(6).toString("base64url");
  await db.user.create({
    data: {
      email,
      name,
      passwordHash: await hashPassword(tempPassword),
      memberships: { create: { merchantId: merchant.id, role: "CONFIRMER" } },
    },
  });
  redirect(`/app/team?created=${encodeURIComponent(email)}&pw=${encodeURIComponent(tempPassword)}`);
}

export async function removeConfirmer(form: FormData) {
  const { merchant } = await requireOwner();
  await db.membership.deleteMany({ where: { id: String(form.get("id")), merchantId: merchant.id, role: "CONFIRMER" } });
  redirect("/app/team?ok=1");
}

// ---------- Billing ----------

function readPlan(form: FormData): { plan: Plan; months: number } {
  const plan = String(form.get("plan")) as Plan;
  const months = [1, 3, 6, 12].includes(Number(form.get("months"))) ? Number(form.get("months")) : 1;
  if (!(plan in PLANS) || plan === "FREE") redirect("/app/billing?error=plan");
  return { plan, months };
}

export async function payManual(form: FormData) {
  const { merchant } = await requireOwner();
  const { plan, months } = readPlan(form);
  const reference = String(form.get("reference") ?? "").trim().slice(0, 100);
  if (reference.length < 4) redirect("/app/billing?error=reference");
  const pending = await db.payment.count({ where: { merchantId: merchant.id, status: "PENDING", method: "MANUAL" } });
  if (pending >= 3) redirect("/app/billing?error=pending");
  await startManualPayment(merchant.id, plan, months, reference);
  redirect("/app/billing?sent=1");
}

export async function payChargily(form: FormData) {
  const { merchant } = await requireOwner();
  if (!chargilyEnabled()) redirect("/app/billing?error=chargily");
  const { plan, months } = readPlan(form);
  const { redirectUrl } = await startChargilyPayment(merchant.id, plan, months);
  redirect(redirectUrl ?? "/app/billing");
}
