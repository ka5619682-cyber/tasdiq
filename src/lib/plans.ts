import type { Plan } from "@prisma/client";

export type PlanInfo = {
  id: Plan;
  name: string;
  price: number; // DZD per month
  monthlyOrders: number; // Infinity = unlimited
  seats: number; // confirmers, owner not counted
  stores: number;
};

export const PLANS: Record<Plan, PlanInfo> = {
  FREE: { id: "FREE", name: "مجانية", price: 0, monthlyOrders: 100, seats: 0, stores: 1 },
  STARTER: { id: "STARTER", name: "مبتدئ", price: 2900, monthlyOrders: 1000, seats: 2, stores: 3 },
  PRO: { id: "PRO", name: "محترف", price: 5900, monthlyOrders: 5000, seats: 5, stores: 10 },
  BUSINESS: { id: "BUSINESS", name: "شركة", price: 9900, monthlyOrders: Infinity, seats: 20, stores: 50 },
};

export const PAID_PLANS = [PLANS.STARTER, PLANS.PRO, PLANS.BUSINESS];

/** The plan in force right now: a paid plan whose period ended falls back to FREE. */
export function effectivePlan(plan: Plan, expiresAt: Date | null, now = new Date()): Plan {
  if (plan === "FREE") return "FREE";
  if (!expiresAt || expiresAt.getTime() < now.getTime()) return "FREE";
  return plan;
}

export function monthStart(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/** Extends from the later of now and the current expiry, so paying early never loses days. */
export function extendPlan(currentExpiry: Date | null, months: number, now = new Date()): Date {
  const base = currentExpiry && currentExpiry > now ? new Date(currentExpiry) : new Date(now);
  base.setMonth(base.getMonth() + months);
  return base;
}
