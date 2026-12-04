import { db } from "./db";
import { riskScore } from "./risk";

/** Risk for a phone, seen from one merchant: shared blacklist + this merchant's own history. */
export async function customerRisk(merchantId: string, phoneHash: string, excludeOrderId?: string) {
  const [blacklist, history] = await Promise.all([
    db.blacklistEntry.findMany({ where: { phoneHash }, select: { merchantId: true, reason: true } }),
    db.order.groupBy({
      by: ["status"],
      where: { merchantId, phoneHash, id: excludeOrderId ? { not: excludeOrderId } : undefined },
      _count: true,
    }),
  ]);
  const count = (s: string) => history.find((h) => h.status === s)?._count ?? 0;
  const input = {
    blacklistCount: new Set(blacklist.map((b) => b.merchantId)).size,
    returned: count("RETURNED"),
    cancelled: count("CANCELLED"),
    delivered: count("DELIVERED"),
  };
  return {
    ...riskScore(input),
    ...input,
    previousOrders: history.reduce((s, h) => s + h._count, 0),
    blacklistedByMe: blacklist.some((b) => b.merchantId === merchantId),
  };
}
