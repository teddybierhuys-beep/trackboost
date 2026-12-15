import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "./session";

export const isStaff = (u: Pick<SessionUser, "role"> | null) =>
  !!u && (u.role === "admin" || u.role === "manager");
export const isAdmin = (u: Pick<SessionUser, "role"> | null) => !!u && u.role === "admin";

/** For pages: redirect to login when signed out. */
export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export async function requireStaff(): Promise<SessionUser> {
  const user = await requireUser("/admin");
  if (!isStaff(user)) redirect("/dashboard");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireStaff();
  if (!isAdmin(user)) redirect("/admin");
  return user;
}

export class AuthError extends Error {
  constructor(message = "You are not allowed to do that.") {
    super(message);
  }
}

/** For server actions and route handlers: throw instead of redirect. */
export async function assertUser(): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) throw new AuthError("Please sign in again.");
  return u;
}
export async function assertStaff(): Promise<SessionUser> {
  const u = await assertUser();
  if (!isStaff(u)) throw new AuthError();
  return u;
}
export async function assertAdmin(): Promise<SessionUser> {
  const u = await assertUser();
  if (!isAdmin(u)) throw new AuthError();
  return u;
}
