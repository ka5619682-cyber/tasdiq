import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { Money } from "@/components/ui";
import { addProduct, toggleProduct } from "../settings-actions";

export default async function ProductsPage() {
  const { merchant } = await requireOwner();
  const products = await db.product.findMany({ where: { merchantId: merchant.id }, orderBy: { createdAt: "desc" } });
  const appUrl = process.env.APP_URL ?? "";
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">المنتجات</h1>
      <p className="text-sm text-slate-600">كل منتج عندو رابط نموذج طلب خاص بيه. حطّو في إعلاناتك على فيسبوك وتيك توك.</p>
      <form action={addProduct} className="card flex flex-wrap items-end gap-2">
        <div className="flex-1"><label className="label">الاسم</label><input name="name" required className="input" /></div>
        <div className="w-40"><label className="label">السعر (دج)</label><input name="price" type="number" min={0} required className="input" /></div>
        <button className="btn-primary">إضافة</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>المنتج</th><th>السعر</th><th>رابط الطلب</th><th /></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                <td>{p.name}</td>
                <td><Money value={p.price} /></td>
                <td dir="ltr" className="text-end"><code className="text-xs">{appUrl}/f/{merchant.slug}?p={p.id}</code></td>
                <td>
                  <form action={toggleProduct}><input type="hidden" name="id" value={p.id} /><button className="text-sm text-slate-600 underline">{p.active ? "إيقاف" : "تفعيل"}</button></form>
                </td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={4} className="py-8 text-center text-slate-500">زيد أول منتج.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
