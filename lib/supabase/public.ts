import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./env";

let client: SupabaseClient | null = null;

/**
 * Cookie-less anon client for public pages. Because it never reads cookies the pages
 * stay cacheable (ISR), which keeps the site fast on weak campus wifi; realtime
 * subscriptions in the browser fill in changes between revalidations.
 */
export function publicClient() {
  client ??= createClient(SUPABASE_URL || "http://localhost:54321", SUPABASE_ANON_KEY || "missing-key", {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
