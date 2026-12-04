import type { OrderStatus } from "@prisma/client";
import { STATUS_LABELS } from "@/lib/orders";
import type { RiskLevel } from "@/lib/risk";

const statusColors: Record<OrderStatus, string> = {
  NEW: "bg-sky-100 text-sky-800",
  NO_ANSWER: "bg-amber-100 text-amber-800",
  POSTPONED: "bg-violet-100 text-violet-800",
  CONFIRMED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-slate-200 text-slate-700",
  SHIPPED: "bg-indigo-100 text-indigo-800",
  DELIVERED: "bg-green-200 text-green-900",
  RETURNED: "bg-red-100 text-red-800",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`badge ${statusColors[status]}`}>{STATUS_LABELS[status]}</span>;
}

const riskText: Record<RiskLevel, [string, string]> = {
  low: ["ثقة عادية", "bg-emerald-100 text-emerald-800"],
  medium: ["انتبه", "bg-amber-100 text-amber-800"],
  high: ["خطر رفض عالي", "bg-red-100 text-red-800"],
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  const [label, cls] = riskText[level];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function Money({ value }: { value: number }) {
  return <span dir="ltr">{value.toLocaleString("fr-DZ")} DA</span>;
}

export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (error) return <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>;
  if (ok) return <p className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{ok}</p>;
  return null;
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="card">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
