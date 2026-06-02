import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import process from "node:process";

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_ANON_KEY;
let client: SupabaseClient | undefined;

export function getSupabaseClient() {
  if (!url || !serviceKey) {
    throw new Error(
      "Missing Supabase configuration. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment.",
    );
  }

  if (!client) {
    client = createClient(url, serviceKey, {
      auth: { persistSession: false },
      global: { fetch },
    });
  }

  return client;
}

export function hasSupabaseConfig() {
  return Boolean(url && serviceKey);
}
