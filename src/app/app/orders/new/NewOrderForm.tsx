"use client";

import { useActionState } from "react";
import { WILAYAS } from "@/lib/wilayas";
import { createManualOrder } from "../actions";

export function NewOrderForm() {
  const [state, action, pending] = useActionState(createManualOrder, undefined);
  return (
    <form action={action} className="card grid gap-3 sm:grid-cols-2">
      <div><label className="label">اسم الزبون</label><input name="customerName" required className="input" /></div>
      <div><label className="label">الهاتف</label><input name="phone" required dir="ltr" className="input" /></div>
      <div>
        <label className="label">الولاية</label>
        <select name="wilaya" required defaultValue="" className="input">
          <option value="" disabled>اختر</option>
          {WILAYAS.map((w) => <option key={w.code} value={w.code}>{String(w.code).padStart(2, "0")} - {w.ar}</option>)}
        </select>
      </div>
      <div><label className="label">البلدية</label><input name="commune" className="input" /></div>
      <div className="sm:col-span-2"><label className="label">العنوان</label><input name="address" className="input" /></div>
      <div><label className="label">المنتج</label><input name="product" required className="input" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label">الكمية</label><input name="qty" type="number" min={1} defaultValue={1} className="input" /></div>
        <div><label className="label">السعر (دج)</label><input name="price" type="number" min={0} required className="input" /></div>
      </div>
      <div><label className="label">سعر التوصيل (دج)</label><input name="shippingFee" type="number" min={0} defaultValue={0} className="input" /></div>
      <div>
        <label className="label">نوع التوصيل</label>
        <select name="deliveryType" className="input"><option value="HOME">للدار</option><option value="DESK">للمكتب</option></select>
      </div>
      <div className="sm:col-span-2"><label className="label">ملاحظة</label><input name="note" className="input" /></div>
      {state?.error && <p className="text-sm text-red-700 sm:col-span-2">{state.error}</p>}
      <button className="btn-primary sm:col-span-2" disabled={pending}>إضافة</button>
    </form>
  );
}
