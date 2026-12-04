import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PublicForm } from "./PublicForm";

export default async function PublicOrderPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string }> }) {
  const { slug } = await params;
  const { p } = await searchParams;
  const merchant = await db.merchant.findUnique({ where: { slug } });
  if (!merchant) notFound();
  const products = await db.product.findMany({ where: { merchantId: merchant.id, active: true }, select: { id: true, name: true, price: true }, orderBy: { createdAt: "asc" } });
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="mb-1 text-2xl font-bold">{merchant.name}</h1>
      <p className="mb-6 text-sm text-slate-600">املأ المعلومات ونتصلو بيك باش نأكدو الطلبية.</p>
      <div className="card">
        {products.length ? <PublicForm slug={slug} products={products} selected={p} /> : <p className="text-slate-600">ما كاش منتجات متوفرة حالياً.</p>}
      </div>
    </main>
  );
}
