import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { OPEN_STATUSES } from "@/lib/orders";
import { monthlyUsage } from "@/lib/usage";
import { Stat } from "@/components/ui";

export default async function Dashboard() {
  const { merchant, plan, user } = await requireMember();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const where = { merchantId: merchant.id };
  const [open, confirmedToday, byStatus, usage, myToday] = await Promise.all([
    db.order.count({ where: { ...where, status: { in: OPEN_STATUSES } } }),
    db.order.count({ where: { ...where, confirmedAt: { gte: today } } }),
    db.order.groupBy({ by: ["status"], where, _count: true }),
    monthlyUsage(merchant.id, plan),
    db.orderEvent.count({ where: { userId: user.id, createdAt: { gte: today }, order: where } }),
  ]);
  const c = (s: string) => byStatus.find((x) => x.status === s)?._count ?? 0;
  const closed = c("DELIVERED") + c("RETURNED");
  const returnRate = closed ? Math.round((c("RETURNED") / closed) * 100) : null;
  const decided = c("CONFIRMED") + c("SHIPPED") + c("DELIVERED") + c("RETURNED") + c("CANCELLED");
  const confirmRate = decided ? Math.round(((decided - c("CANCELLED")) / decided) * 100) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">مرحبا {user.name}</h1>
        <Link href="/app/next" className="btn-primary">أكّد الطلبية التالية ({open})</Link>
      </div>
      {usage.over && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          فتّ حد الباقة هذا الشهر ({usage.used}/{usage.limit}). الطلبيات الجديدة تتسجل، بصح التأكيد متوقف حتى <Link href="/app/billing" className="font-semibold underline">تطوّر الباقة</Link>.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="في الانتظار" value={open} hint="جديدة، ما ردّش، مؤجلة" />
        <Stat label="أُكّدت اليوم" value={confirmedToday} hint={`أنت سجّلت ${myToday} عملية اليوم`} />
        <Stat label="نسبة التأكيد" value={confirmRate == null ? "—" : `${confirmRate}%`} />
        <Stat label="نسبة المرتجعات" value={returnRate == null ? "—" : `${returnRate}%`} hint="من الطرود المُسلّمة والمرتجعة" />
      </div>
      <div className="card">
        <p className="text-sm text-slate-600">استهلاك الشهر</p>
        <p className="mt-1 font-semibold">{usage.used} / {usage.limit === Infinity ? "بلا حدود" : usage.limit} طلبية</p>
        {usage.limit !== Infinity && (
          <div className="mt-2 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-brand-500" style={{ width: `${Math.min(100, (usage.used / usage.limit) * 100)}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}
