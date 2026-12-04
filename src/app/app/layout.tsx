import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { PLANS } from "@/lib/plans";
import { logout } from "../(auth)/actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, merchant, plan, isOwner } = await requireMember();
  const links = [
    ["/app", "الرئيسية"],
    ["/app/next", "أكّد الطلبية التالية"],
    ["/app/orders", "الطلبيات"],
    ...(isOwner
      ? [
          ["/app/products", "المنتجات"],
          ["/app/stores", "المتاجر والربط"],
          ["/app/team", "الفريق"],
          ["/app/billing", "الاشتراك"],
        ]
      : []),
  ];
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-slate-200 bg-white md:min-h-screen md:w-60 md:border-b-0 md:border-e">
        <div className="p-4">
          <p className="text-lg font-bold text-brand-700">Tasdiq</p>
          <p className="truncate text-sm text-slate-600">{merchant.name}</p>
          <span className="badge mt-1 bg-brand-50 text-brand-700">{PLANS[plan].name}</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
              {label}
            </Link>
          ))}
          {user.isPlatformAdmin && <Link href="/admin" className="rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">إدارة المنصة</Link>}
        </nav>
        <form action={logout} className="p-4">
          <p className="mb-2 truncate text-xs text-slate-500">{user.name}</p>
          <button className="text-sm text-slate-600 hover:text-slate-900">خروج</button>
        </form>
      </aside>
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
