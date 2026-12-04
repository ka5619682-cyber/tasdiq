import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { SESSION_COOKIE, sessionCookieOptions, signSession, verifySession } from "./session";
import { effectivePlan } from "./plans";

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

export async function checkPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function startSession(userId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await signSession(userId), sessionCookieOptions);
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function currentUser() {
  const jar = await cookies();
  const uid = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!uid) return null;
  return db.user.findUnique({ where: { id: uid } });
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

/** The signed-in user with their merchant (one merchant per user for now). */
export async function requireMember() {
  const user = await requireUser();
  const membership = await db.membership.findFirst({
    where: { userId: user.id },
    include: { merchant: true },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) redirect(user.isPlatformAdmin ? "/admin" : "/login");
  const plan = effectivePlan(membership.merchant.plan, membership.merchant.planExpiresAt);
  return { user, membership, merchant: membership.merchant, plan, isOwner: membership.role === "OWNER" };
}

export async function requireOwner() {
  const ctx = await requireMember();
  if (!ctx.isOwner) redirect("/app");
  return ctx;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!user.isPlatformAdmin) redirect("/app");
  return user;
}
