import { createHash } from "node:crypto";

/**
 * Normalizes an Algerian phone number to the local 10-digit form (0XXXXXXXXX).
 * Accepts +213, 00213 and 213 prefixes, spaces, dots and dashes.
 * Mobile numbers start with 05, 06 or 07; landlines with 02, 03 or 04 and have 9 digits.
 * Returns null when the number is not a valid Algerian number.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+213")) digits = "0" + digits.slice(4);
  else if (digits.startsWith("00213")) digits = "0" + digits.slice(5);
  else if (digits.startsWith("213") && digits.length >= 11) digits = "0" + digits.slice(3);
  if (/^0[567]\d{8}$/.test(digits)) return digits;
  if (/^0[234]\d{7}$/.test(digits)) return digits;
  return null;
}

/** One-way hash used for the shared blacklist. The pepper must never change after launch. */
export function hashPhone(normalized: string): string {
  const pepper = process.env.PHONE_PEPPER ?? "";
  return createHash("sha256").update(`${pepper}:${normalized}`).digest("hex");
}

/** International form for WhatsApp links: 213XXXXXXXXX */
export function toWhatsApp(normalized: string): string {
  return "213" + normalized.slice(1);
}
