"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { markPaymentPaid, rejectPayment } from "@/lib/payments";

export async function approvePayment(form: FormData) {
  await requireAdmin();
  await markPaymentPaid(String(form.get("id")));
  revalidatePath("/admin");
}

export async function declinePayment(form: FormData) {
  await requireAdmin();
  await rejectPayment(String(form.get("id")));
  revalidatePath("/admin");
}
