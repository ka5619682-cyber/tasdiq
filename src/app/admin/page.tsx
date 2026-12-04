import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { PLANS, effectivePlan, monthStart } from "@/lib/plans";
import { Money, Stat } from "@/components/ui";
import { approvePayment, declinePayment } from "./actions";

export default async function AdminPage() {
  await requireAdmin();
  const [pending, merchants, ordersMonth, revenueMonth] = await Promise.all([
    db.payment.findMany({ where: { status: "PENDING" }, include: { merchant: true }, orderBy: { createdAt: "asc" } }),
    db.merchant.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { _count: { select: { orders: true, memberships: true } } } }),
    db.order.count({ where: { createdAt: { gte: monthStart() } } }),
    db.payment.aggregate({ where: { status: "PAID", paidAt: { gte: monthStart() } }, _sum: { amount: true } }),
  ]);
  const paying = merchants.filter((m) => effectivePlan(m.plan, m.planExpiresAt) !== "FREE").length;

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">إدارة المنصة</h1>
        <Link href="/app" className="btn-secondary">رجوع</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="التجار" value={merchants.length} />
        <Stat label="مشتركين بالدفع" value={paying} />
        <Stat label="طلبيات هذا الشهر" value={ordersMonth} />
        <Stat label="مداخيل الشهر" value={<Money value={revenueMonth._sum.amount ?? 0} />} />
      </div>

      <section className="card overflow-x-auto p-0">
        <h2 className="p-4 font-semibold">دفعات في الانتظار ({pending.length})</h2>
        <table className="table">
          <thead><tr><th>التاجر</th><th>الباقة</th><th>المدة</th><th>المبلغ</th><th>رقم العملية</th><th>التاريخ</th><th /></tr></thead>
          <tbody>
            {pending.map((p) => (
              <tr key={p.id}>
                <td>{p.merchant.name}</td>
                <td>{PLANS[p.plan].name}</td>
                <td>{p.months}</td>
                <td><Money value={p.amount} /></td>
                <td dir="ltr" className="text-end font-mono">{p.reference}</td>
                <td dir="ltr" className="text-end">{p.createdAt.toLocaleString("fr-DZ", { dateStyle: "short", timeStyle: "short" })}</td>
                <td className="flex gap-2">
                  <form action={approvePayment}><input type="hidden" name="id" value={p.id} /><button className="btn-primary px-3 py-1">قبول</button></form>
                  <form action={declinePayment}><input type="hidden" name="id" value={p.id} /><button className="btn-secondary px-3 py-1">رفض</button></form>
                </td>
              </tr>
            ))}
            {pending.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-slate-500">ما كاش.</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card overflow-x-auto p-0">
        <h2 className="p-4 font-semibold">التجار</h2>
        <table className="table">
          <thead><tr><th>المتجر</th><th>الهاتف</th><th>الباقة</th><th>تنتهي</th><th>الطلبيات</th><th>الأعضاء</th><th>التسجيل</th></tr></thead>
          <tbody>
            {merchants.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td dir="ltr" className="text-end">{m.phone}</td>
                <td>{PLANS[effectivePlan(m.plan, m.planExpiresAt)].name}</td>
                <td dir="ltr" className="text-end">{m.planExpiresAt?.toLocaleDateString("fr-DZ") ?? "—"}</td>
                <td>{m._count.orders}</td>
                <td>{m._count.memberships}</td>
                <td dir="ltr" className="text-end">{m.createdAt.toLocaleDateString("fr-DZ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
