import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { INQUIRY_CATEGORIES, INQUIRY_STATUSES, OPEN_STATUSES, normalizeStatus } from "@/lib/inquiries/categories";
import type { Lead, LeadSource, LeadStatus } from "@/types/lead";

interface LeadRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  source: Lead["source"];
  status: string;
  notes: string | null;
  reference?: string | null;
  province?: string | null;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
}

export function mapLeadRow(row: LeadRow): Lead {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    source: row.source,
    status: normalizeStatus(row.status),
    notes: row.notes,
    reference: row.reference ?? null,
    province: row.province ?? null,
    archivedAt: row.archived_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface LeadFilters {
  status?: LeadStatus;
  category?: LeadSource;
  /** Name, email, phone or reference. */
  q?: string;
  archived?: boolean;
}

// PostgREST filter syntax uses , ( ) and . as delimiters; strip them from
// free-text search so a search can't change the query's shape.
export function sanitizeSearch(q: string): string {
  return q.replace(/[,()*%\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Throws on database errors so callers can show "couldn't load" instead of an empty list. */
export async function getLeads(filters: LeadFilters = {}): Promise<Lead[]> {
  const supabase = createAdminClient();
  let query = supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(500);
  if (filters.status) query = filters.status === "in_progress" ? query.in("status", ["in_progress", "active"]) : query.eq("status", filters.status);
  if (filters.category) query = query.eq("source", filters.category);
  query = filters.archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  const q = filters.q ? sanitizeSearch(filters.q) : "";
  if (q) {
    // Quoted so a search with spaces stays one value.
    const like = `"%${q}%"`;
    query = query.or(`name.ilike.${like},email.ilike.${like},phone.ilike.${like},reference.ilike.${like}`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data as LeadRow[] | null)?.map(mapLeadRow) ?? [];
}

/** Count only — used by the admin navigation badge on every page. */
export async function getNewLeadCount(): Promise<number> {
  try {
    const supabase = createAdminClient();
    const { count, error } = await supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("status", "new")
      .is("archived_at", null);
    if (error) throw error;
    return count ?? 0;
  } catch (err) {
    console.error("getNewLeadCount failed:", err);
    return 0;
  }
}

export type StatusCounts = Record<LeadStatus, number> & { all: number; archived: number };

export function emptyStatusCounts(): StatusCounts {
  const counts = { all: 0, archived: 0 } as StatusCounts;
  for (const s of INQUIRY_STATUSES) counts[s.value] = 0;
  return counts;
}

export async function getLeadStatusCounts(): Promise<StatusCounts> {
  const counts = emptyStatusCounts();
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.from("leads").select("status, archived_at");
    if (error) throw error;

    for (const row of (data as { status: string; archived_at: string | null }[] | null) ?? []) {
      if (row.archived_at) {
        counts.archived += 1;
        continue;
      }
      counts.all += 1;
      counts[normalizeStatus(row.status)] += 1;
    }
    return counts;
  } catch (err) {
    console.error("getLeadStatusCounts failed:", err);
    return counts;
  }
}

export async function getLeadById(id: string): Promise<Lead | null> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.from("leads").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? mapLeadRow(data as LeadRow) : null;
  } catch (err) {
    console.error("getLeadById failed:", err);
    return null;
  }
}

export interface LeadSubmission {
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export async function getLatestSubmissionForLead(leadId: string): Promise<LeadSubmission | null> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("form_submissions")
      .select("type, payload, created_at")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    return {
      type: data.type,
      payload: (data.payload as Record<string, unknown>) ?? {},
      createdAt: data.created_at,
    };
  } catch (err) {
    console.error("getLatestSubmissionForLead failed:", err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export interface DashboardStats {
  open: number;
  newCount: number;
  last7Days: number;
  last30Days: number;
  completed30Days: number;
  byStatus: StatusCounts;
  byCategory30Days: { value: LeadSource; label: string; count: number }[];
  vehicles: { available: number; reserved: number; sold: number; draft: number; total: number };
  recent: Lead[];
}

const DAY = 24 * 60 * 60 * 1000;

/** Pure: turns raw rows into the dashboard numbers. Exported for tests. */
export function summarizeLeads(
  rows: { status: string; source: string; created_at: string; updated_at: string; archived_at: string | null }[],
  now = Date.now(),
) {
  const byStatus = emptyStatusCounts();
  const byCategory = new Map<string, number>();
  let open = 0;
  let last7Days = 0;
  let last30Days = 0;
  let completed30Days = 0;

  for (const row of rows) {
    const created = new Date(row.created_at).getTime();
    if (now - created <= 30 * DAY) {
      last30Days += 1;
      byCategory.set(row.source, (byCategory.get(row.source) ?? 0) + 1);
    }
    if (now - created <= 7 * DAY) last7Days += 1;
    if (row.archived_at) {
      byStatus.archived += 1;
      continue;
    }
    const status = normalizeStatus(row.status);
    byStatus.all += 1;
    byStatus[status] += 1;
    if (OPEN_STATUSES.has(status)) open += 1;
    if (status === "completed" && now - new Date(row.updated_at).getTime() <= 30 * DAY) completed30Days += 1;
  }

  const byCategory30Days = INQUIRY_CATEGORIES.map((c) => ({ value: c.value, label: c.label, count: byCategory.get(c.value) ?? 0 }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  return { open, newCount: byStatus.new, last7Days, last30Days, completed30Days, byStatus, byCategory30Days };
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = createAdminClient();
  const [leadsResult, vehiclesResult, recentResult] = await Promise.all([
    supabase.from("leads").select("status, source, created_at, updated_at, archived_at"),
    supabase.from("vehicles").select("status"),
    supabase.from("leads").select("*").is("archived_at", null).order("created_at", { ascending: false }).limit(6),
  ]);
  if (leadsResult.error) throw leadsResult.error;
  if (vehiclesResult.error) throw vehiclesResult.error;
  if (recentResult.error) throw recentResult.error;

  const vehicles = { available: 0, reserved: 0, sold: 0, draft: 0, total: 0 };
  for (const row of (vehiclesResult.data as { status: keyof typeof vehicles }[] | null) ?? []) {
    vehicles.total += 1;
    if (row.status in vehicles) vehicles[row.status] += 1;
  }

  return {
    ...summarizeLeads((leadsResult.data as Parameters<typeof summarizeLeads>[0] | null) ?? []),
    vehicles,
    recent: ((recentResult.data as LeadRow[] | null) ?? []).map(mapLeadRow),
  };
}
