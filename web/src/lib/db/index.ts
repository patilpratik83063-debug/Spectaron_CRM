import { LocalRepo } from "./local";
import type { Repo } from "./repo";
import { SupabaseRepo } from "./supabase";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const DEMO_FLAG = "vistaleads-mode";

/** True when this build has a real backend. The demo is still reachable via enterDemo(). */
export const supabaseConfigured = !!(url && key);
const wantsDemo = !supabaseConfigured || localStorage.getItem(DEMO_FLAG) === "demo";

export const repo: Repo = wantsDemo ? new LocalRepo() : new SupabaseRepo(url!, key!);
export const isDemo = repo.mode === "demo";

export function enterDemo() {
  localStorage.setItem(DEMO_FLAG, "demo");
  window.location.href = "/";
}
export function exitDemo() {
  localStorage.removeItem(DEMO_FLAG);
  window.location.href = "/";
}

export { LocalRepo, SupabaseRepo };
export type { Repo };
