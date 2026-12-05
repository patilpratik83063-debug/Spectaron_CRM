import type { TableMap, TableName } from "../types";

export type Filter<T> = Partial<{ [K in keyof T]: T[K] }>;

export interface CreateOrgArgs {
  org_name: string;
  industry: string;
  member_name: string;
  phone: string;
  email?: string | null;
}
export interface JoinOrgArgs {
  code: string;
  member_name: string;
  phone: string;
}
export interface RpcResult {
  org_id: string;
  member_id: string;
}

/**
 * Minimal table gateway used by the whole app.
 * Two implementations: LocalRepo (demo mode, localStorage) and SupabaseRepo.
 * In Supabase, tenant isolation is enforced by Row Level Security; the app
 * still always passes org_id so both backends behave the same.
 */
export interface Repo {
  readonly mode: "demo" | "supabase";
  list<T extends TableName>(table: T, filter?: Filter<TableMap[T]>): Promise<TableMap[T][]>;
  insert<T extends TableName>(table: T, rows: Partial<TableMap[T]>[]): Promise<TableMap[T][]>;
  update<T extends TableName>(table: T, id: string, patch: Partial<TableMap[T]>): Promise<TableMap[T]>;
  remove<T extends TableName>(table: T, id: string): Promise<void>;
  /** Case-insensitive substring search on one text column, scoped to an org. */
  search<T extends TableName>(table: T, orgId: string, column: keyof TableMap[T] & string, query: string): Promise<TableMap[T][]>;
  createOrganization(args: CreateOrgArgs): Promise<RpcResult>;
  joinOrganization(args: JoinOrgArgs): Promise<RpcResult>;
}
