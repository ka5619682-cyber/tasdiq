"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkPassword, endSession, hashPassword, startSession } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";

export type FormState = { error?: string } | undefined;

function slugify(name: string) {
  const base = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
  return `${base || "shop"}-${randomBytes(3).toString("hex")}`;
}

const signupSchema = z.object({
  name: z.string().trim().min(2, "الاسم قصير"),
  shop: z.string().trim().min(2, "اسم المتجر قصير"),
  phone: z.string().trim(),
  email: z.email("البريد غير صحيح").transform((e) => e.toLowerCase()),
  password: z.string().min(8, "كلمة السر لازم 8 حروف على الأقل"),
});

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, shop, phone, email, password } = parsed.data;
  const normalized = normalizePhone(phone);
  if (!normalized) return { error: "رقم الهاتف غير صحيح" };
  if (await db.user.findUnique({ where: { email } })) return { error: "هذا البريد مسجل من قبل" };

  const user = await db.user.create({
    data: {
      email,
      name,
      passwordHash: await hashPassword(password),
      memberships: {
        create: {
          role: "OWNER",
          merchant: {
            create: {
              name: shop,
              slug: slugify(shop),
              phone: normalized,
              stores: { create: { name: "نموذج الطلب", platform: "FORM", webhookSecret: randomBytes(24).toString("hex") } },
            },
          },
        },
      },
    },
  });
  await startSession(user.id);
  redirect("/app");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await checkPassword(password, user.passwordHash))) return { error: "البريد أو كلمة السر غير صحيحة" };
  await startSession(user.id);
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : user.isPlatformAdmin ? "/admin" : "/app");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
