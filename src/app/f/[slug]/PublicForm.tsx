"use client";

import { useActionState, useState } from "react";
import { WILAYAS } from "@/lib/wilayas";
import { submitPublicOrder } from "./actions";

type P = { id: string; name: string; price: number };

export function PublicForm({ slug, products, selected }: { slug: string; products: P[]; selected?: string }) {
  const [state, action, pending] = useActionState(submitPublicOrder, undefined);
  const [productId, setProductId] = useState(selected && products.some((p) => p.id === selected) ? selected : products[0]?.id);
  const [qty, setQty] = useState(1);
  const product = products.find((p) => p.id === productId);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="slug" value={slug} />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div>
        <label className="label">المنتج</label>
        <select name="productId" value={productId} onChange={(e) => setProductId(e.target.value)} className="input">
          {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.price.toLocaleString("fr-DZ")} دج</option>)}
        </select>
      </div>
      <div><label className="label">الكمية</label><input name="qty" type="number" min={1} max={20} value={qty} onChange={(e) => setQty(Number(e.target.value) || 1)} className="input" /></div>
      <div><label className="label">الاسم واللقب</label><input name="customerName" required autoComplete="name" className="input" /></div>
      <div><label className="label">رقم الهاتف</label><input name="phone" type="tel" required autoComplete="tel" dir="ltr" placeholder="05 XX XX XX XX" className="input" /></div>
      <div>
        <label className="label">الولاية</label>
        <select name="wilaya" required defaultValue="" className="input">
          <option value="" disabled>اختر الولاية</option>
          {WILAYAS.map((w) => <option key={w.code} value={w.code}>{String(w.code).padStart(2, "0")} - {w.ar}</option>)}
        </select>
      </div>
      <div><label className="label">البلدية</label><input name="commune" required className="input" /></div>
      <div><label className="label">العنوان (اختياري)</label><input name="address" className="input" /></div>
      <div>
        <label className="label">التوصيل</label>
        <select name="deliveryType" className="input"><option value="HOME">للدار</option><option value="DESK">للمكتب</option></select>
      </div>
      {product && <p className="text-lg font-bold">المجموع: {(product.price * qty).toLocaleString("fr-DZ")} دج <span className="text-sm font-normal text-slate-500">+ التوصيل، الدفع عند الاستلام</span></p>}
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full py-3 text-base" disabled={pending}>{pending ? "..." : "اطلب الآن"}</button>
    </form>
  );
}
