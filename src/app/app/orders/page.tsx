import Link from "next/link";
import type { OrderStatus, Prisma } from "@prisma/client";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { STATUS_LABELS } from "@/lib/orders";
import { normalizePhone } from "@/lib/phone";
import { wilayaName } from "@/lib/wilayas";
import { Money, StatusBadge } from "@/components/ui";

const PAGE = 50;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string; empty?: string }> }) {
  const { merchant } = await requireMember();
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS_LABELS ? (sp.status as OrderStatus) : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.trim();
  const where: Prisma.OrderWhereInput = { merchantId: merchant.id, status };
  if (q) {
    const phone = normalizePhone(q);
    where.OR = phone ? [{ phone }] : [{ customerName: { contains: q, mode: "insensitive" } }, { externalId: q }];
  }
  const [orders, total, counts] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { assignedTo: { select: { name: true } } } }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], where: { merchantId: merchant.id }, _count: true }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const qs = (p: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, q, ...p })) if (v) u.set(k, v);
    return `?${u}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">الطلبيات</h1>
        <div className="flex gap-2">
          <Link href="/app/orders/new" className="btn-secondary">+ طلبية يدوية</Link>
          <Link href="/app/next" className="btn-primary">أكّد التالية</Link>
        </div>
      </div>
      {sp.empty && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">ما بقات حتى طلبية تستنى التأكيد. صحّة!</p>}
      <div className="flex flex-wrap gap-2">
        <Link href={qs({ status: undefined, page: undefined })} className={`badge ${!status ? "bg-slate-800 text-white" : "bg-white text-slate-700 border border-slate-200"}`}>الكل</Link>
        {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
          <Link key={s} href={qs({ status: s, page: undefined })} className={`badge ${status === s ? "bg-slate-800 text-white" : "bg-white text-slate-700 border border-slate-200"}`}>
            {STATUS_LABELS[s]} ({count(s)})
          </Link>
        ))}
      </div>
      <form className="flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} placeholder="ابحث بالهاتف أو الاسم أو رقم الطلبية" className="input max-w-sm" />
        <button className="btn-secondary">بحث</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr><th>الزبون</th><th>الهاتف</th><th>الولاية</th><th>المبلغ</th><th>الحالة</th><th>محاولات</th><th>المؤكِّد</th><th>التاريخ</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50">
                <td><Link href={`/app/orders/${o.id}`} className="font-semibold text-brand-700">{o.customerName}</Link></td>
                <td dir="ltr" className="text-end">{o.phone}</td>
                <td>{o.wilaya ? wilayaName(o.wilaya) : <span className="text-red-600">ناقصة</span>}</td>
                <td><Money value={o.total + o.shippingFee} /></td>
                <td><StatusBadge status={o.status} /></td>
                <td>{o.attempts}</td>
                <td className="text-slate-500">{o.assignedTo?.name ?? "—"}</td>
                <td className="text-slate-500" dir="ltr">{o.createdAt.toLocaleString("fr-DZ", { dateStyle: "short", timeStyle: "short" })}</td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-slate-500">ما كاش طلبيات.</td></tr>}
          </tbody>
        </table>
      </div>
      {total > PAGE && (
        <div className="flex justify-center gap-2">
          {page > 1 && <Link href={qs({ page: String(page - 1) })} className="btn-secondary">السابق</Link>}
          <span className="px-3 py-2 text-sm text-slate-600">{page} / {Math.ceil(total / PAGE)}</span>
          {page * PAGE < total && <Link href={qs({ page: String(page + 1) })} className="btn-secondary">التالي</Link>}
        </div>
      )}
    </div>
  );
}
