import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { normalizePhone, toWhatsApp } from "@/lib/phone";
import { parseWilaya } from "@/lib/wilayas";
import { effectivePlan, extendPlan } from "@/lib/plans";
import { riskScore } from "@/lib/risk";
import { mapShopifyOrder, mapWooOrder, verifyBase64Hmac } from "@/lib/orders";
import { verifyChargilySignature } from "@/lib/payments";

describe("normalizePhone", () => {
  it.each([
    ["0555 12 34 56", "0555123456"],
    ["+213 661-23-45-67", "0661234567"],
    ["00213771234567", "0771234567"],
    ["213551234567", "0551234567"],
    ["021 23 45 67", "021234567"],
  ])("%s -> %s", (input, out) => expect(normalizePhone(input)).toBe(out));

  it.each(["12345", "0855123456", "05551234", "+33612345678"])("rejects %s", (input) =>
    expect(normalizePhone(input)).toBeNull(),
  );

  it("builds WhatsApp numbers", () => expect(toWhatsApp("0555123456")).toBe("213555123456"));
});

describe("parseWilaya", () => {
  it.each([
    ["16", 16],
    ["DZ-31", 31],
    ["Alger", 16],
    ["Béjaïa", 6],
    ["bejaia", 6],
    ["الجزائر", 16],
    ["58 - El Meniaa", 58],
  ] as const)("%s -> %d", (input, code) => expect(parseWilaya(input)).toBe(code));
  it("returns null for unknown", () => expect(parseWilaya("Paris")).toBeNull());
  it("returns null for 0 and 59", () => {
    expect(parseWilaya("0")).toBeNull();
    expect(parseWilaya("59")).toBeNull();
  });
});

describe("plans", () => {
  const now = new Date("2026-12-04T10:00:00Z");
  it("expired paid plan falls back to FREE", () => {
    expect(effectivePlan("PRO", new Date("2026-12-01"), now)).toBe("FREE");
    expect(effectivePlan("PRO", new Date("2027-01-01"), now)).toBe("PRO");
    expect(effectivePlan("PRO", null, now)).toBe("FREE");
  });
  it("extends from the later of now and current expiry", () => {
    expect(extendPlan(null, 1, now).toISOString().slice(0, 10)).toBe("2027-01-04");
    expect(extendPlan(new Date("2026-12-20T00:00:00Z"), 1, now).toISOString().slice(0, 10)).toBe("2027-01-20");
    expect(extendPlan(new Date("2026-11-01T00:00:00Z"), 3, now).toISOString().slice(0, 10)).toBe("2027-03-04");
  });
});

describe("riskScore", () => {
  it("new customer is low risk", () => expect(riskScore({ blacklistCount: 0, returned: 0, cancelled: 0, delivered: 0 }).level).toBe("low"));
  it("blacklisted by one merchant is high", () => expect(riskScore({ blacklistCount: 1, returned: 0, cancelled: 0, delivered: 0 }).level).toBe("high"));
  it("one return is medium", () => expect(riskScore({ blacklistCount: 0, returned: 1, cancelled: 0, delivered: 0 }).level).toBe("medium"));
  it("deliveries earn trust back", () => expect(riskScore({ blacklistCount: 0, returned: 1, cancelled: 0, delivered: 2 }).level).toBe("low"));
});

describe("webhook mapping", () => {
  it("maps a WooCommerce order", () => {
    const o = mapWooOrder({
      id: 812,
      billing: { first_name: "Amine", last_name: "B", phone: "0555123456", city: "Bab Ezzouar", state: "DZ-16", address_1: "Cité 5 Juillet" },
      line_items: [{ name: "Montre", quantity: 2, price: 2500 }],
      shipping_total: "400.00",
      customer_note: "après 17h",
    });
    expect(o).toMatchObject({ externalId: "812", customerName: "Amine B", wilaya: 16, commune: "Bab Ezzouar", shippingFee: 400 });
    expect(o.items).toEqual([{ name: "Montre", qty: 2, price: 2500 }]);
  });

  it("maps a Shopify order and falls back to wilaya 0 when unknown", () => {
    const o = mapShopifyOrder({
      id: 5550001,
      shipping_address: { first_name: "Sara", last_name: "K", phone: "+213661234567", city: "Somewhere", address1: "Rue 1" },
      line_items: [{ title: "Sac", quantity: 1, price: "3900.00" }],
      total_shipping_price_set: { shop_money: { amount: "600.00" } },
    });
    expect(o).toMatchObject({ externalId: "5550001", customerName: "Sara K", phone: "+213661234567", wilaya: 0, shippingFee: 600 });
    expect(o.items).toEqual([{ name: "Sac", qty: 1, price: 3900 }]);
  });
});

describe("signatures", () => {
  const body = JSON.stringify({ id: 1 });
  it("verifies base64 HMAC (Woo/Shopify)", () => {
    const sig = createHmac("sha256", "s3cret").update(body).digest("base64");
    expect(verifyBase64Hmac(body, "s3cret", sig)).toBe(true);
    expect(verifyBase64Hmac(body, "wrong", sig)).toBe(false);
    expect(verifyBase64Hmac(body, "s3cret", null)).toBe(false);
  });
  it("verifies Chargily hex HMAC", () => {
    const sig = createHmac("sha256", "key").update(body).digest("hex");
    expect(verifyChargilySignature(body, sig, "key")).toBe(true);
    expect(verifyChargilySignature(body + " ", sig, "key")).toBe(false);
  });
});
