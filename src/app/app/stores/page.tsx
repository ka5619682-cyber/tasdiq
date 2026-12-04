import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { PLANS } from "@/lib/plans";
import { Flash } from "@/components/ui";
import { addStore, deleteStore } from "../settings-actions";

const errors: Record<string, string> = { limit: "وصلت لعدد المتاجر في باقتك", platform: "منصة غير معروفة" };

export default async function StoresPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { merchant, plan } = await requireOwner();
  const sp = await searchParams;
  const stores = await db.store.findMany({ where: { merchantId: merchant.id }, orderBy: { createdAt: "asc" } });
  const appUrl = process.env.APP_URL ?? "";
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">المتاجر والربط</h1>
      <Flash ok={sp.ok ? "تم" : undefined} error={sp.error ? errors[sp.error] ?? "خطأ" : undefined} />
      <p className="text-sm text-slate-600">{stores.filter((s) => s.platform !== "FORM").length} / {PLANS[plan].stores} متجر مربوط في باقتك (نموذج الطلب مجاني دائماً).</p>

      {stores.map((s) => (
        <div key={s.id} className="card space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{s.name} <span className="badge bg-slate-100 text-slate-700">{s.platform}</span></h2>
            {s.platform !== "FORM" && (
              <form action={deleteStore}><input type="hidden" name="id" value={s.id} /><button className="text-sm text-red-600">حذف</button></form>
            )}
          </div>
          {s.platform === "FORM" && (
            <p className="text-sm">رابط نموذج الطلب العام: <code dir="ltr" className="text-xs">{appUrl}/f/{merchant.slug}</code></p>
          )}
          {s.platform === "WOOCOMMERCE" && (
            <div className="space-y-1 text-sm">
              <p>في WooCommerce: الإعدادات ← متقدم ← Webhooks ← إضافة. الموضوع: <b>Order created</b>.</p>
              <p>Delivery URL: <code dir="ltr" className="text-xs">{appUrl}/api/webhooks/woocommerce/{s.id}</code></p>
              <p>Secret: <code dir="ltr" className="text-xs">{s.webhookSecret}</code></p>
            </div>
          )}
          {s.platform === "SHOPIFY" && (
            <div className="space-y-1 text-sm">
              <p>في Shopify: Settings ← Notifications ← Webhooks ← Create webhook. Event: <b>Order creation</b>, Format: JSON.</p>
              <p>URL: <code dir="ltr" className="text-xs">{appUrl}/api/webhooks/shopify/{s.id}</code></p>
              <p className="text-slate-500">لازم السر اللي يظهر تحت قائمة الـ Webhooks في Shopify يكون نفسو اللي حطيتو هنا.</p>
            </div>
          )}
        </div>
      ))}

      <form action={addStore} className="card grid gap-3 sm:grid-cols-4 sm:items-end">
        <div><label className="label">اسم المتجر</label><input name="name" required className="input" /></div>
        <div>
          <label className="label">المنصة</label>
          <select name="platform" className="input"><option value="WOOCOMMERCE">WooCommerce</option><option value="SHOPIFY">Shopify</option></select>
        </div>
        <div><label className="label">سر Shopify (اختياري)</label><input name="secret" dir="ltr" className="input" /></div>
        <button className="btn-primary">ربط متجر</button>
      </form>
    </div>
  );
}
