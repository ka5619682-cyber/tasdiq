import Link from "next/link";
import { PLANS } from "@/lib/plans";

const features = [
  ["لوحة تأكيد سريعة", "المؤكِّد يشوف الطلبية، يعيّط أو يبعث واتساب بضغطة، ويسجل النتيجة. الطلبية التالية تجي وحدها."],
  ["كشف الزبائن المشبوهين", "قائمة سوداء مشتركة بين التجار (بأرقام مشفّرة) وتاريخ المرتجعات، باش تعرف شكون يرفض الطرد قبل ما تبعثلو."],
  ["كل الطلبيات في بلاصة وحدة", "نموذج طلب جاهز، WooCommerce وShopify. الطلبيات توصل وحدها بلا نسخ ولصق."],
  ["فريق التأكيد", "زيد مؤكّدين بحسابات خاصة، وشوف شكون أكّد قداش."],
];

export default function Landing() {
  return (
    <main>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <span className="text-xl font-bold text-brand-700">Tasdiq</span>
        <nav className="flex gap-2">
          <Link href="/login" className="btn-secondary">دخول</Link>
          <Link href="/signup" className="btn-primary">ابدا مجاناً</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-4xl font-bold leading-tight md:text-5xl">قلّل الطرود المرتجعة وأكّد طلبياتك في دقائق</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          كل طرد يرجع يكلّفك بين 500 و900 دج. Tasdiq يجمع طلبياتك، يساعد فريقك يأكّدها بسرعة، وينبّهك على الزبائن اللي يرفضو.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/signup" className="btn-primary px-6 py-3 text-base">أنشئ حسابك مجاناً</Link>
        </div>
        <p className="mt-3 text-sm text-slate-500">100 طلبية في الشهر مجاناً، بلا بطاقة.</p>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 md:grid-cols-2">
        {features.map(([t, d]) => (
          <div key={t} className="card">
            <h3 className="text-lg font-semibold">{t}</h3>
            <p className="mt-2 text-slate-600">{d}</p>
          </div>
        ))}
      </section>

      <section id="pricing" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="mb-8 text-center text-3xl font-bold">الأسعار</h2>
        <div className="grid gap-4 md:grid-cols-4">
          {Object.values(PLANS).map((p) => (
            <div key={p.id} className={`card ${p.id === "PRO" ? "border-brand-500 ring-2 ring-brand-100" : ""}`}>
              <h3 className="font-semibold">{p.name}</h3>
              <p className="mt-2 text-3xl font-bold" dir="ltr">{p.price.toLocaleString("fr-DZ")} <span className="text-base font-medium">DA</span></p>
              <p className="text-sm text-slate-500">في الشهر</p>
              <ul className="mt-4 space-y-1 text-sm text-slate-700">
                <li>{p.monthlyOrders === Infinity ? "طلبيات بلا حدود" : `${p.monthlyOrders.toLocaleString("fr-DZ")} طلبية/شهر`}</li>
                <li>{p.seats === 0 ? "المالك فقط" : `${p.seats} مؤكِّدين`}</li>
                <li>{p.stores} متجر</li>
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-slate-500">الدفع بـ BaridiMob أو CCP، والدفع بالبطاقة الذهبية وCIB قريباً.</p>
      </section>

      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">© {new Date().getFullYear()} Tasdiq</footer>
    </main>
  );
}
