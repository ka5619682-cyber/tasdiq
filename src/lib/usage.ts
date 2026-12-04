import type { Plan } from "@prisma/client";
import { db } from "./db";
import { PLANS, monthStart } from "./plans";

export async function monthlyUsage(merchantId: string, plan: Plan) {
  const used = await db.order.count({ where: { merchantId, createdAt: { gte: monthStart() } } });
  const limit = PLANS[plan].monthlyOrders;
  return { used, limit, over: used > limit };
}
