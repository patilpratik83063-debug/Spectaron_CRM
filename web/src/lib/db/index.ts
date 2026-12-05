import { LocalRepo } from "./local";
import type { Repo } from "./repo";
import { SupabaseRepo } from "./supabase";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const repo: Repo = url && key ? new SupabaseRepo(url, key) : new LocalRepo();
export const isDemo = repo.mode === "demo";
export { LocalRepo, SupabaseRepo };
export type { Repo };
