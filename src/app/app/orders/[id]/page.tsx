import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { db } from "@/lib/db";
import { customerRisk } from "@/lib/customer";
import { OPEN_STATUSES, STATUS_LABELS, type OrderItem } from "@/lib/orders";
import { toWhatsApp } from "@/lib/phone";
import { wilayaName } from "@/lib/wilayas";
import { Flash, Money, RiskBadge, StatusBadge } from "@/components/ui";
import { setStatus, toggleBlacklist, updateOrderDetails } from "../actions";
import { WilayaSelect } from "../WilayaSelect";

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { merchant, isOwner } = await requireMember();
  const order = await db.order.findFirst({
    where: { id, merchantId: merchant.id },
    include: { events: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } }, store: true },
  });
  if (!order) notFound();
  const risk = await customerRisk(merchant.id, order.phoneHash, order.id);
  const items = order.items as unknown as OrderItem[];
  const isOpen = OPEN_STATUSES.includes(order.status);
  const waText = encodeURIComponent(
    `السلام عليكم ${order.customerName}، معاك ${merchant.name}. نأكدو معاك طلبيتك: ${items.map((i) => `${i.qty} × ${i.name}`).join("، ")}. المجموع ${(order.total + order.shippingFee).toLocaleString("fr-DZ")} دج. واش نبعثوهالك؟`,
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/app/orders" className="text-sm text-slate-600">← الطلبيات</Link>
        <Link href="/app/next" className="btn-secondary">الطلبية التالية</Link>
      </div>
      <Flash ok={sp.ok ? "تم الحفظ" : undefined} error={sp.error ? "ما نقدروش نديرو هذا التغيير" : undefined} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{order.customerName}</h1>
            <StatusBadge status={order.status} />
            <RiskBadge level={risk.level} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a href={`tel:${order.phone}`} className="btn-primary text-lg" dir="ltr">📞 {order.phone}</a>
            <a href={`https://wa.me/${toWhatsApp(order.phone)}?text=${waText}`} target="_blank" rel="noreferrer" className="btn-secondary">واتساب</a>
          </div>
          <div className="text-sm text-slate-600">
            {risk.previousOrders > 0 ? (
              <p>طلبيات سابقة عندك: {risk.previousOrders} (مُسلّمة {risk.delivered}، مرتجعة {risk.returned}، ملغاة {risk.cancelled})</p>
            ) : (
              <p>زبون جديد عندك.</p>
            )}
            {risk.blacklistCount > 0 && <p className="font-semibold text-red-700">هذا الرقم في القائمة السوداء عند {risk.blacklistCount} تاجر.</p>}
          </div>

          <table className="table">
            <thead><tr><th>المنتج</th><th>الكمية</th><th>السعر</th></tr></thead>
            <tbody>
              {items.map((i, n) => (
                <tr key={n}><td>{i.name}</td><td>{i.qty}</td><td><Money value={i.price * i.qty} /></td></tr>
              ))}
              <tr><td>التوصيل</td><td /><td><Money value={order.shippingFee} /></td></tr>
              <tr className="font-bold"><td>المجموع</td><td /><td><Money value={order.total + order.shippingFee} /></td></tr>
            </tbody>
          </table>
          {order.note && <p className="rounded-lg bg-slate-50 p-3 text-sm">ملاحظة الزبون: {order.note}</p>}

          <form action={setStatus} className="space-y-3 border-t border-slate-100 pt-4">
            <input type="hidden" name="orderId" value={order.id} />
            <input type="hidden" name="next" value={isOpen ? "1" : "0"} />
            <textarea name="note" placeholder="ملاحظة (اختياري)" className="input" rows={2} />
            <div className="flex flex-wrap gap-2">
              <button name="status" value="CONFIRMED" className="btn-primary">✓ مؤكدة</button>
              <button name="status" value="NO_ANSWER" className="btn-warn">ما ردّش</button>
              <button name="status" value="CANCELLED" className="btn-danger">ملغاة</button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="datetime-local" name="callbackAt" className="input max-w-xs" />
              <button name="status" value="POSTPONED" className="btn-secondary">أجّل للوقت هذا</button>
            </div>
            {isOwner && (
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <span className="self-center text-sm text-slate-500">بعد الإرسال:</span>
                <button name="status" value="SHIPPED" className="btn-secondary">مُرسلة</button>
                <button name="status" value="DELIVERED" className="btn-secondary">مُسلّمة</button>
                <button name="status" value="RETURNED" className="btn-secondary">مرتجعة</button>
              </div>
            )}
          </form>
        </div>

        <div className="space-y-4">
          <form action={updateOrderDetails} className="card space-y-3">
            <h2 className="font-semibold">معلومات التوصيل</h2>
            <input type="hidden" name="orderId" value={order.id} />
            <div><label className="label">الاسم</label><input name="customerName" defaultValue={order.customerName} className="input" /></div>
            <div><label className="label">الولاية {!order.wilaya && <span className="text-red-600">(ناقصة)</span>}</label><WilayaSelect defaultValue={order.wilaya} /></div>
            <div><label className="label">البلدية</label><input name="commune" defaultValue={order.commune} className="input" /></div>
            <div><label className="label">العنوان</label><input name="address" defaultValue={order.address} className="input" /></div>
            <div>
              <label className="label">نوع التوصيل</label>
              <select name="deliveryType" defaultValue={order.deliveryType} className="input">
                <option value="HOME">للدار</option>
                <option value="DESK">للمكتب (Stop desk)</option>
              </select>
            </div>
            <button className="btn-secondary w-full">حفظ</button>
          </form>

          <form action={toggleBlacklist} className="card space-y-2">
            <input type="hidden" name="orderId" value={order.id} />
            {risk.blacklistedByMe ? (
              <button className="btn-secondary w-full">نحّيه من القائمة السوداء</button>
            ) : (
              <>
                <input name="reason" placeholder="السبب (مثلاً: رفض الطرد)" className="input" />
                <button className="btn-danger w-full">زيدو للقائمة السوداء</button>
              </>
            )}
          </form>

          <div className="card">
            <h2 className="mb-2 font-semibold">السجل</h2>
            <p className="mb-2 text-xs text-slate-500">
              {wilayaName(order.wilaya)} · {order.store?.name ?? "يدوية"} · محاولات {order.attempts}
              {order.callbackAt && ` · إعادة الاتصال ${order.callbackAt.toLocaleString("fr-DZ", { dateStyle: "short", timeStyle: "short" })}`}
            </p>
            <ul className="space-y-2 text-sm">
              {order.events.map((e) => (
                <li key={e.id} className="border-s-2 border-slate-200 ps-3">
                  <p>{e.status ? STATUS_LABELS[e.status] : "تعديل"} {e.note && <span className="text-slate-600">· {e.note}</span>}</p>
                  <p className="text-xs text-slate-500">{e.user?.name ?? "النظام"} · <span dir="ltr">{e.createdAt.toLocaleString("fr-DZ", { dateStyle: "short", timeStyle: "short" })}</span></p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
