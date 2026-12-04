import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { PAID_PLANS, PLANS } from "@/lib/plans";
import { chargilyEnabled } from "@/lib/payments";
import { monthlyUsage } from "@/lib/usage";
import { Flash, Money } from "@/components/ui";
import { payChargily, payManual } from "../settings-actions";

const errors: Record<string, string> = {
  quota: "فتّ عدد الطلبيات في باقتك هذا الشهر. طوّر الباقة باش تكمّل التأكيد.",
  reference: "حط رقم العملية كما يبان في BaridiMob",
  pending: "عندك طلبات دفع في الانتظار، نراجعوهم قريب",
  plan: "باقة غير صحيحة",
  chargily: "الدفع بالبطاقة مازال ما تفعّلش",
};
const statusText = { PENDING: "في المراجعة", PAID: "مدفوع", REJECTED: "مرفوض" } as const;

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ sent?: string; paid?: string; error?: string }> }) {
  const { merchant, plan } = await requireOwner();
  const sp = await searchParams;
  const [usage, payments] = await Promise.all([
    monthlyUsage(merchant.id, plan),
    db.payment.findMany({ where: { merchantId: merchant.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const ok = sp.sent ? "وصلنا طلب الدفع. الباقة تتفعّل بعد التحقق (عادة في أقل من 24 ساعة)." : sp.paid ? "شكراً! الدفع يتأكد في دقائق." : undefined;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">الاشتراك</h1>
      <Flash ok={ok} error={sp.error ? errors[sp.error] : undefined} />
      <div className="card">
        <p>باقتك الحالية: <b>{PLANS[plan].name}</b>
          {plan !== "FREE" && merchant.planExpiresAt && <> · تنتهي <span dir="ltr">{merchant.planExpiresAt.toLocaleDateString("fr-DZ")}</span></>}
        </p>
        <p className="text-sm text-slate-600">هذا الشهر: {usage.used} / {usage.limit === Infinity ? "بلا حدود" : usage.limit} طلبية</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {PAID_PLANS.map((p) => (
          <div key={p.id} className="card space-y-3">
            <h2 className="text-lg font-semibold">{p.name}</h2>
            <p className="text-2xl font-bold"><Money value={p.price} /> <span className="text-sm font-normal text-slate-500">/ شهر</span></p>
            <p className="text-sm text-slate-600">{p.monthlyOrders === Infinity ? "بلا حدود" : `${p.monthlyOrders} طلبية`} · {p.seats} مؤكِّدين · {p.stores} متاجر</p>
            <form action={payManual} className="space-y-2">
              <input type="hidden" name="plan" value={p.id} />
              <select name="months" className="input">
                <option value="1">شهر</option><option value="3">3 أشهر</option><option value="6">6 أشهر</option><option value="12">12 شهر</option>
              </select>
              <input name="reference" placeholder="رقم عملية BaridiMob / CCP" required className="input" dir="ltr" />
              <button className="btn-primary w-full">أرسلت الدفع</button>
            </form>
            {chargilyEnabled() && (
              <form action={payChargily}>
                <input type="hidden" name="plan" value={p.id} />
                <input type="hidden" name="months" value="1" />
                <button className="btn-secondary w-full">ادفع بالبطاقة الذهبية / CIB</button>
              </form>
            )}
          </div>
        ))}
      </div>
      <div className="card text-sm">
        <p className="font-semibold">كيفاش تخلص بـ BaridiMob أو CCP</p>
        <p className="mt-1">ابعث المبلغ (السعر × عدد الأشهر) لـ RIP: <code dir="ltr">{process.env.MANUAL_PAY_RIP}</code> باسم {process.env.MANUAL_PAY_NAME}، ومن بعد حط رقم العملية فوق.</p>
      </div>

      {payments.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>التاريخ</th><th>الباقة</th><th>المدة</th><th>المبلغ</th><th>الطريقة</th><th>الحالة</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td dir="ltr" className="text-end">{p.createdAt.toLocaleDateString("fr-DZ")}</td>
                  <td>{PLANS[p.plan].name}</td>
                  <td>{p.months} شهر</td>
                  <td><Money value={p.amount} /></td>
                  <td>{p.method === "MANUAL" ? "BaridiMob/CCP" : p.method}</td>
                  <td>{statusText[p.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
