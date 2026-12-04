/**
 * Creates the platform admin and, outside production, a demo merchant with sample orders.
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=... npm run db:seed
 */
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { hashPhone } from "../src/lib/phone";

const db = new PrismaClient();

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@tasdiq.local").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "admin12345";
  await db.user.upsert({
    where: { email: adminEmail },
    update: { isPlatformAdmin: true },
    create: { email: adminEmail, name: "Admin", passwordHash: await bcrypt.hash(adminPassword, 10), isPlatformAdmin: true },
  });
  console.log(`admin: ${adminEmail}`);

  if (process.env.NODE_ENV === "production") return;
  if (await db.user.findUnique({ where: { email: "demo@tasdiq.local" } })) return;

  const owner = await db.user.create({
    data: { email: "demo@tasdiq.local", name: "Karim", passwordHash: await bcrypt.hash("demo12345", 10) },
  });
  const merchant = await db.merchant.create({
    data: {
      name: "Boutique Demo",
      slug: "demo",
      phone: "0555000000",
      memberships: { create: { userId: owner.id, role: "OWNER" } },
      stores: { create: { name: "نموذج الطلب", platform: "FORM", webhookSecret: randomBytes(24).toString("hex") } },
      products: { create: [{ name: "ساعة ذكية", price: 4500 }, { name: "سماعات بلوتوث", price: 2900 }] },
    },
    include: { stores: true },
  });
  const samples = [
    ["أمين بن علي", "0555123456", 16, "باب الزوار", "NEW"],
    ["سارة قاسمي", "0661234567", 31, "بئر الجير", "NEW"],
    ["يوسف مراد", "0771234567", 19, "العلمة", "NO_ANSWER"],
    ["نسرين حداد", "0550987654", 25, "الخروب", "CONFIRMED"],
    ["رياض بوزيد", "0698765432", 9, "بوفاريك", "RETURNED"],
  ] as const;
  for (const [name, phone, wilaya, commune, status] of samples) {
    await db.order.create({
      data: {
        merchantId: merchant.id,
        storeId: merchant.stores[0].id,
        customerName: name,
        phone,
        phoneHash: hashPhone(phone),
        wilaya,
        commune,
        items: [{ name: "ساعة ذكية", qty: 1, price: 4500 }],
        total: 4500,
        shippingFee: 600,
        status,
        attempts: status === "NO_ANSWER" ? 1 : 0,
        confirmedAt: status === "CONFIRMED" ? new Date() : null,
        events: { create: { status: "NEW", note: "بيانات تجريبية" } },
      },
    });
  }
  console.log("demo: demo@tasdiq.local / demo12345");
}

main().finally(() => db.$disconnect());
