import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { Flash } from "@/components/ui";
import { addConfirmer, removeConfirmer } from "../settings-actions";

const errors: Record<string, string> = { limit: "وصلت لعدد المؤكّدين في باقتك. طوّر الباقة.", input: "تأكد من الاسم والبريد", exists: "هذا البريد عندو حساب من قبل" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; created?: string; pw?: string }> }) {
  const { merchant, plan } = await requireOwner();
  const sp = await searchParams;
  const since = new Date();
  since.setDate(since.getDate() - 7);
  const members = await db.membership.findMany({ where: { merchantId: merchant.id }, include: { user: true }, orderBy: { createdAt: "asc" } });
  const stats = await db.orderEvent.groupBy({
    by: ["userId", "status"],
    where: { order: { merchantId: merchant.id }, createdAt: { gte: since }, status: { in: ["CONFIRMED", "CANCELLED", "NO_ANSWER"] } },
    _count: true,
  });
  const stat = (uid: string, s: string) => stats.find((x) => x.userId === uid && x.status === s)?._count ?? 0;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">الفريق</h1>
      <Flash ok={sp.ok ? "تم" : undefined} error={sp.error ? errors[sp.error] : undefined} />
      {sp.created && (
        <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
          تم إنشاء حساب <b dir="ltr">{sp.created}</b>. كلمة السر المؤقتة: <code dir="ltr" className="font-bold">{sp.pw}</code> (ابعثها للمؤكِّد، ما تبانش مرة أخرى).
        </div>
      )}
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>مؤكدة (7 أيام)</th><th>ملغاة</th><th>ما ردّش</th><th /></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>{m.user.name}</td>
                <td dir="ltr" className="text-end">{m.user.email}</td>
                <td>{m.role === "OWNER" ? "مالك" : "مؤكِّد"}</td>
                <td>{stat(m.userId, "CONFIRMED")}</td>
                <td>{stat(m.userId, "CANCELLED")}</td>
                <td>{stat(m.userId, "NO_ANSWER")}</td>
                <td>{m.role === "CONFIRMER" && <form action={removeConfirmer}><input type="hidden" name="id" value={m.id} /><button className="text-sm text-red-600">نحّي</button></form>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form action={addConfirmer} className="card grid gap-3 sm:grid-cols-3 sm:items-end">
        <div><label className="label">الاسم</label><input name="name" required className="input" /></div>
        <div><label className="label">البريد</label><input name="email" type="email" required dir="ltr" className="input" /></div>
        <button className="btn-primary">زيد مؤكِّد ({members.filter((m) => m.role === "CONFIRMER").length}/{PLANS[plan].seats})</button>
      </form>
    </div>
  );
}
