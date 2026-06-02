import { randomUUID, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient, hasSupabaseConfig } from "./supabase.server";

type KeyType = "normal" | "admin" | "trial";

type KeyRow = {
  id: string;
  key_value: string;
  type: KeyType;
  expires_at: string | null;
  created_at: string;
};

type SessionRow = {
  id: string;
  token: string;
  role: "normal" | "admin" | "trial";
  key_id: string | null;
  key_type: KeyType | null;
  expires_at: string;
  created_at: string;
};

const fallbackDatabase = {
  keys: [] as KeyRow[],
  sessions: [] as SessionRow[],
};

function makeKeyValue(prefix: string) {
  const segments = Array.from({ length: 4 }, () => randomBytes(2).toString("hex").toUpperCase());
  return `${prefix}-${segments.join("-")}`;
}

function nowIso() {
  return new Date().toISOString();
}

function normalizeKeyRow(row: any): KeyRow {
  return {
    id: String(row.id),
    key_value: String(row.key_value),
    type: row.type as KeyType,
    expires_at: row.expires_at ? String(row.expires_at) : null,
    created_at: String(row.created_at),
  };
}

function normalizeSessionRow(row: any): SessionRow {
  return {
    id: String(row.id),
    token: String(row.token),
    role: row.role as "normal" | "admin" | "trial",
    key_id: row.key_id ? String(row.key_id) : null,
    key_type: row.key_type ? (row.key_type as KeyType) : null,
    expires_at: String(row.expires_at),
    created_at: String(row.created_at),
  };
}

function getClient() {
  if (!hasSupabaseConfig()) {
    return null;
  }
  return getSupabaseClient();
}

async function queryClient<T>(fn: (client: SupabaseClient) => Promise<T>): Promise<T> {
  const client = getClient();
  if (!client) {
    throw new Error("Supabase is not configured");
  }
  return fn(client);
}

export async function createKeyRow(type: KeyType, expiresAt: string | null) {
  const record: Omit<KeyRow, "id"> = {
    key_value: makeKeyValue(type === "trial" ? "TRIAL" : type === "admin" ? "ADMIN" : "KEY"),
    type,
    expires_at: expiresAt,
    created_at: nowIso(),
  };

  if (getClient()) {
    const { data, error } = await queryClient((client) =>
      client
        .from("keys")
        .insert(record)
        .select("id,key_value,type,expires_at,created_at")
        .single(),
    );
    if (error) {
      throw new Error(error.message);
    }
    return normalizeKeyRow(data);
  }

  const row: KeyRow = { id: randomUUID(), ...record };
  fallbackDatabase.keys.push(row);
  return row;
}

export async function getKeyByValue(keyValue: string) {
  if (getClient()) {
    const { data, error } = await queryClient((client) =>
      client
        .from("keys")
        .select("id,key_value,type,expires_at,created_at")
        .eq("key_value", keyValue)
        .limit(1)
        .single(),
    );
    if (error && error.code !== "PGRST116") {
      throw new Error(error.message);
    }
    return data ? normalizeKeyRow(data) : null;
  }

  return fallbackDatabase.keys.find((key) => key.key_value === keyValue) ?? null;
}

export async function listKeyRows() {
  if (getClient()) {
    const { data, error } = await queryClient((client) =>
      client.from("keys").select("id,key_value,type,expires_at,created_at").order("created_at", { ascending: false }),
    );
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map(normalizeKeyRow);
  }

  return [...fallbackDatabase.keys].sort((a, b) => (a.created_at > b.created_at ? -1 : 1));
}

export async function deleteKeyRow(id: string) {
  if (getClient()) {
    const { error } = await queryClient((client) => client.from("keys").delete().eq("id", id));
    if (error) {
      throw new Error(error.message);
    }
    return;
  }

  fallbackDatabase.keys = fallbackDatabase.keys.filter((key) => key.id !== id);
}

export async function createSessionRow(
  role: "normal" | "admin" | "trial",
  keyId: string | null,
  keyType: KeyType | null,
  expiresAt: string,
) {
  const row: Omit<SessionRow, "id"> = {
    token: randomUUID(),
    role,
    key_id: keyId,
    key_type: keyType,
    expires_at: expiresAt,
    created_at: nowIso(),
  };

  if (getClient()) {
    const { data, error } = await queryClient((client) =>
      client.from("sessions").insert(row).select("id,token,role,key_id,key_type,expires_at,created_at").single(),
    );
    if (error) {
      throw new Error(error.message);
    }
    return normalizeSessionRow(data);
  }

  const sessionRow: SessionRow = { id: randomUUID(), ...row };
  fallbackDatabase.sessions.push(sessionRow);
  return sessionRow;
}

export async function getSessionByToken(token: string) {
  if (getClient()) {
    const { data, error } = await queryClient((client) =>
      client
        .from("sessions")
        .select("id,token,role,key_id,key_type,expires_at,created_at")
        .eq("token", token)
        .limit(1)
        .single(),
    );
    if (error && error.code !== "PGRST116") {
      throw new Error(error.message);
    }
    return data ? normalizeSessionRow(data) : null;
  }

  return fallbackDatabase.sessions.find((session) => session.token === token) ?? null;
}

export async function deleteSessionByToken(token: string) {
  if (getClient()) {
    const { error } = await queryClient((client) => client.from("sessions").delete().eq("token", token));
    if (error) {
      throw new Error(error.message);
    }
    return;
  }

  fallbackDatabase.sessions = fallbackDatabase.sessions.filter((session) => session.token !== token);
}

export async function listSessions() {
  if (getClient()) {
    const { data, error } = await queryClient((client) =>
      client.from("sessions").select("id,token,role,key_id,key_type,expires_at,created_at").order("created_at", { ascending: false }),
    );
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map(normalizeSessionRow);
  }

  return [...fallbackDatabase.sessions].sort((a, b) => (a.created_at > b.created_at ? -1 : 1));
}

export const ADMIN_USERNAME = "Biscuit";
export const ADMIN_PASSWORD = "lwihdilh783h8h2dli83h@278638";
export const SESSION_SECRET = process.env.SESSION_SECRET ?? "dev-session-secret";
