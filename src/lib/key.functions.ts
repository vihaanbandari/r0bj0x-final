import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const SESSION_TOKEN_COOKIE_NAME = "session_token";

function parseExpiration(expirationMinutes?: number, customDate?: string) {
  if (customDate) {
    const date = new Date(customDate);
    if (Number.isNaN(date.getTime())) {
      throw new Error("Invalid expiration date");
    }
    return date.toISOString();
  }

  if (expirationMinutes) {
    return new Date(Date.now() + expirationMinutes * 60 * 1000).toISOString();
  }

  return null;
}

function expiredAt(expiresAt: string | null) {
  return expiresAt ? new Date(expiresAt).getTime() < Date.now() : false;
}

function normalizeToken(token: string) {
  return token.trim();
}

export const validateKey = createServerFn({ method: "POST" })
  .inputValidator(z.object({ key: z.string().min(6).max(200) }))
  .handler(async ({ data }) => {
    const keyModule = await import("./key.server");
    const keyRow = await keyModule.getKeyByValue(data.key.trim());
    if (!keyRow) {
      return { success: false, error: "Key not found." };
    }

    if (expiredAt(keyRow.expires_at)) {
      return { success: false, error: "This key has expired." };
    }

    const sessionExpiresAt = keyRow.expires_at ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const session = await keyModule.createSessionRow(
      keyRow.type === "admin" ? "admin" : keyRow.type === "trial" ? "trial" : "normal",
      keyRow.id,
      keyRow.type,
      sessionExpiresAt,
    );

    return {
      success: true,
      token: session.token,
      session: {
        role: session.role,
        keyType: session.key_type,
        expiresAt: session.expires_at,
      },
    };
  });

export const validateSession = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1).optional() }))
  .handler(async ({ data }) => {
    const keyModule = await import("./key.server");
    const token = data.token ? normalizeToken(data.token) : null;
    if (!token) {
      return { session: null };
    }

    const session = await keyModule.getSessionByToken(token);
    if (!session || new Date(session.expires_at).getTime() < Date.now()) {
      if (session) {
        await keyModule.deleteSessionByToken(token);
      }
      return { session: null };
    }

    return {
      session: {
        role: session.role,
        keyType: session.key_type,
        expiresAt: session.expires_at,
      },
    };
  });

export const requestTrialSession = createServerFn({ method: "POST" })
  .handler(async () => {
    const keyModule = await import("./key.server");
    const expiration = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const keyRow = await keyModule.createKeyRow("trial", expiration);
    const session = await keyModule.createSessionRow("trial", keyRow.id, keyRow.type, expiration);

    return {
      success: true,
      token: session.token,
      trialKey: keyRow.key_value,
      expiresAt: expiration,
    };
  });

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ username: z.string().min(1), password: z.string().min(1) }))
  .handler(async ({ data }) => {
    const keyModule = await import("./key.server");
    const username = data.username.trim();
    const password = data.password.trim();

    if (username !== keyModule.ADMIN_USERNAME || password !== keyModule.ADMIN_PASSWORD) {
      return { success: false, error: "Invalid admin credentials." };
    }

    const session = await keyModule.createSessionRow(
      "admin",
      null,
      "admin",
      new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    );

    return { success: true, token: session.token };
  });

export const validateAdminSession = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1).optional() }))
  .handler(async ({ data }) => {
    const keyModule = await import("./key.server");
    const token = data.token ? normalizeToken(data.token) : null;
    if (!token) {
      return { authorized: false };
    }

    const session = await keyModule.getSessionByToken(token);
    if (!session || session.role !== "admin" || new Date(session.expires_at).getTime() < Date.now()) {
      if (session) {
        await keyModule.deleteSessionByToken(token);
      }
      return { authorized: false };
    }

    return { authorized: true };
  });

export const listKeys = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1) }))
  .handler(async ({ data }) => {
    const keyModule = await import("./key.server");
    const adminSession = await keyModule.getSessionByToken(normalizeToken(data.token));
    if (!adminSession || adminSession.role !== "admin" || new Date(adminSession.expires_at).getTime() < Date.now()) {
      throw new Error("Unauthorized");
    }

    const keys = await keyModule.listKeyRows();
    return { keys };
  });

export const generateKey = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      token: z.string().min(1),
      type: z.enum(["normal", "admin", "trial"]),
      expirationMinutes: z.number().int().positive().optional(),
      expirationDate: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const keyModule = await import("./key.server");
    const adminSession = await keyModule.getSessionByToken(normalizeToken(data.token));
    if (!adminSession || adminSession.role !== "admin" || new Date(adminSession.expires_at).getTime() < Date.now()) {
      throw new Error("Unauthorized");
    }

    const expiresAt = parseExpiration(data.expirationMinutes, data.expirationDate) ?? null;
    const keyRow = await keyModule.createKeyRow(data.type, expiresAt);
    return { key: keyRow };
  });

export const deleteKey = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1), id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const keyModule = await import("./key.server");
    const adminSession = await keyModule.getSessionByToken(normalizeToken(data.token));
    if (!adminSession || adminSession.role !== "admin" || new Date(adminSession.expires_at).getTime() < Date.now()) {
      throw new Error("Unauthorized");
    }

    await keyModule.deleteKeyRow(data.id);
    return { success: true };
  });

export const signOut = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token: z.string().min(1) }))
  .handler(async ({ data }) => {
    const keyModule = await import("./key.server");
    await keyModule.deleteSessionByToken(normalizeToken(data.token));
    return { success: true };
  });
