export type RiskLevel = "low" | "medium" | "high";

export type RiskInput = {
  /** Distinct merchants (including this one) that blacklisted the phone. */
  blacklistCount: number;
  /** This merchant's past orders for the phone, by final status. */
  returned: number;
  cancelled: number;
  delivered: number;
};

/** Simple, explainable score: refused parcels weigh most, delivered parcels earn trust back. */
export function riskScore(r: RiskInput): { level: RiskLevel; score: number } {
  const score = r.blacklistCount * 40 + r.returned * 30 + r.cancelled * 10 - r.delivered * 15;
  const level: RiskLevel = score >= 40 ? "high" : score >= 15 ? "medium" : "low";
  return { level, score: Math.max(0, score) };
}
