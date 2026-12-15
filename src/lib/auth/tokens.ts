import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { authTokens } from "@/db/schema";
import { secretToken, sha256 } from "@/lib/ids";

type TokenType = "verify_email" | "reset_password";
const TTL: Record<TokenType, number> = { verify_email: 48 * 36e5, reset_password: 1 * 36e5 };

/** Creates a single-use token. Only its hash is stored. Older unused tokens of the same type are revoked. */
export async function issueToken(userId: string, type: TokenType): Promise<string> {
  const token = secretToken();
  await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(authTokens.userId, userId), eq(authTokens.type, type), isNull(authTokens.usedAt)));
  await db.insert(authTokens).values({
    userId,
    type,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + TTL[type]),
  });
  return token;
}

/** Marks the token used and returns its user id, or null when invalid/expired/used. */
export async function consumeToken(token: string, type: TokenType): Promise<string | null> {
  if (!token || token.length > 200) return null;
  const [row] = await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(authTokens.tokenHash, sha256(token)),
        eq(authTokens.type, type),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, new Date()),
      ),
    )
    .returning({ userId: authTokens.userId });
  return row?.userId ?? null;
}
