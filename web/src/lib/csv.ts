import Papa from "papaparse";
import type { Lead, Member } from "./types";
import { formatPhone } from "./utils";

export function leadsToCsv(leads: Lead[], members: Member[]) {
  const byId = new Map(members.map((m) => [m.id, m]));
  return Papa.unparse(
    leads.map((l) => ({
      name: l.name,
      phone: formatPhone(l.phone),
      stage: l.stage,
      temperature: l.temperature ?? "",
      owner: l.owner_member_id ? byId.get(l.owner_member_id)?.name ?? "" : "",
      source: l.source,
      city: l.city ?? "",
      need: l.need ?? "",
      budget: l.budget ?? "",
      next_follow_up_at: l.next_follow_up_at ?? "",
      created_at: l.created_at,
    })),
  );
}

export interface ImportRow {
  name: string;
  phone: string;
  source?: string;
  stage?: string;
  city?: string;
  need?: string;
  budget?: string;
  owner?: string;
}

const ALIASES: Record<keyof ImportRow, string[]> = {
  name: ["name", "customer", "customer name", "full name", "lead name"],
  phone: ["phone", "mobile", "phone number", "mobile number", "contact", "number"],
  source: ["source", "lead source"],
  stage: ["stage", "status"],
  city: ["city", "location"],
  need: ["need", "requirement", "interest", "product"],
  budget: ["budget"],
  owner: ["owner", "rep", "assigned to", "telecaller"],
};

export function parseLeadCsv(text: string): { rows: ImportRow[]; errors: string[] } {
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });
  const headers = (parsed.meta.fields ?? []).map((h) => h.trim().toLowerCase());
  const map: Partial<Record<keyof ImportRow, string>> = {};
  for (const key of Object.keys(ALIASES) as (keyof ImportRow)[]) {
    const idx = headers.findIndex((h) => ALIASES[key].includes(h));
    if (idx >= 0) map[key] = parsed.meta.fields![idx];
  }
  const errors: string[] = parsed.errors.slice(0, 5).map((e) => `Row ${e.row}: ${e.message}`);
  if (!map.phone) errors.unshift("No phone column found (expected 'phone' or 'mobile').");
  const rows: ImportRow[] = [];
  for (const r of parsed.data) {
    const get = (k: keyof ImportRow) => (map[k] ? (r[map[k]!] ?? "").trim() : "");
    const phone = get("phone");
    if (!phone) continue;
    rows.push({ name: get("name") || "Unknown", phone, source: get("source"), stage: get("stage"), city: get("city"), need: get("need"), budget: get("budget"), owner: get("owner") });
  }
  return { rows, errors };
}

export const SAMPLE_CSV = `name,phone,source,city,need,budget,owner
Rakesh Kulkarni,9876543210,Facebook Lead Ads,Pune,Goa package for 4,50000,Priya Jadhav
Sunita Patwardhan,+91 98220 12345,Website,Nashik,Kerala honeymoon,,
`;
