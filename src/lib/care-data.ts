import { createClient } from "@supabase/supabase-js";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
export const searchSchema = z.object({
  q: z.string().default(""),
  state: z.string().default(""),
  rating: z.coerce.number().min(0).max(5).catch(0).default(0),
  zero: z.preprocess((v) => v === true || v === "true", z.boolean()).default(false),
  safe: z.preprocess((v) => v === true || v === "true", z.boolean()).default(false),
  ownership: z.string().default(""),
  sort: z.string().default("rating"),
  page: z.coerce.number().int().min(0).catch(0).default(0),
});
export interface Facility {
  ccn: string;
  slug: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  beds: number;
  ownership_type: string;
  changed_ownership_last_12m: boolean;
  abuse_icon: boolean;
  overall_rating: number;
  health_inspection_rating: number;
  staffing_rating: number;
  quality_measure_rating: number;
  rn_hours_per_resident_day: number;
  total_nurse_hours_per_day: number;
  weekend_nurse_hours_per_day: number;
  nurse_turnover_pct: number;
  total_fines_amount: number;
  total_fines_count: number;
  total_deficiencies_count: number;
  updated_at: string;
}
export interface Penalty {
  id: string;
  penalty_date: string;
  penalty_type: string;
  fine_amount: number;
}
export interface Deficiency {
  id: string;
  survey_date: string;
  deficiency_tag: string;
  category: string;
  description: string;
  scope_severity: string;
}
export const states =
  "AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,DC:District of Columbia,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming"
    .split(",")
    .map((x) => {
      const [code = "", name = ""] = x.split(":");
      return { code, name };
    });
export const money = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);
export const number = (n: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(Number(n) || 0);
export const pageRange = (page: number) => [page * 24, (page + 1) * 24 - 1] as const;
export const canCompare = (selected: Facility[], f: Facility) =>
  selected.some((x) => x.ccn === f.ccn) || selected.length < 3;
export const meta = (title: string, description: string) => ({
  meta: [
    { title: `${title} | CareAudit` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} | CareAudit` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
function client() {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key =
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_ANON_KEY"];
  return url && key
    ? createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : null;
}
export const spotlightOptions = queryOptions({
  queryKey: ["spotlight"],
  queryFn: async () => {
    const db = client();
    if (!db) return null;
    const { data, error } = await db
      .from("facilities")
      .select("*")
      .gt("total_fines_amount", 0)
      .order("total_fines_amount", { ascending: false })
      .limit(6);
    if (error) throw error;
    return data as Facility[];
  },
});
export type Filters = {
  q: string;
  state: string;
  rating: number;
  zero: boolean;
  safe: boolean;
  ownership: string;
  sort: string;
  page: number;
};
export function filters(s: Record<string, unknown>): Filters {
  return {
    q: typeof s["q"] === "string" ? s["q"] : "",
    state: typeof s["state"] === "string" ? s["state"] : "",
    rating: Math.min(5, Math.max(0, Number(s["rating"]) || 0)),
    zero: s["zero"] === true || s["zero"] === "true",
    safe: s["safe"] === true || s["safe"] === "true",
    ownership: typeof s["ownership"] === "string" ? s["ownership"] : "",
    sort: typeof s["sort"] === "string" ? s["sort"] : "rating",
    page: Math.max(0, Math.floor(Number(s["page"]) || 0)),
  };
}
export function directoryOptions(f: Filters) {
  return queryOptions({
    queryKey: ["facilities", f],
    queryFn: async () => {
      const db = client();
      if (!db) return null;
      let query = db.from("facilities").select("*", { count: "exact" });
      const q = f.q.trim().replace(/[(),%]/g, "");
      if (q) {
        if (/^\d{5}$/.test(q)) query = query.eq("zip", q);
        else if (/^[A-Za-z]{2}$/.test(q)) query = query.eq("state", q.toUpperCase());
        else query = query.or(`name.ilike.%${q}%,city.ilike.%${q}%,state.ilike.%${q}%`);
      }
      if (f.state) query = query.eq("state", f.state);
      if (f.rating) query = query.gte("overall_rating", f.rating);
      if (f.zero) query = query.eq("total_fines_amount", 0);
      if (f.safe) query = query.eq("abuse_icon", false);
      if (f.ownership) query = query.eq("ownership_type", f.ownership);
      const column =
        f.sort === "beds" ? "beds" : f.sort === "rating" ? "overall_rating" : "total_fines_amount";
      const [a, b] = pageRange(f.page);
      const { data, count, error } = await query
        .order(column, { ascending: f.sort === "low" })
        .order("ccn")
        .range(a, b);
      if (error) throw error;
      return { rows: data as Facility[], count: count ?? 0 };
    },
  });
}
export function reportOptions(slug: string) {
  return queryOptions({
    queryKey: ["report", slug],
    queryFn: async () => {
      const db = client();
      if (!db) return null;
      const { data, error } = await db.from("facilities").select("*").eq("slug", slug).single();
      if (error) throw error;
      const facility = data as Facility;
      const [p, d] = await Promise.all([
        db
          .from("penalties")
          .select("*")
          .eq("ccn", facility.ccn)
          .order("penalty_date", { ascending: false }),
        db
          .from("deficiencies")
          .select("*")
          .eq("ccn", facility.ccn)
          .order("survey_date", { ascending: false }),
      ]);
      if (p.error) throw p.error;
      if (d.error) throw d.error;
      return { facility, penalties: p.data as Penalty[], deficiencies: d.data as Deficiency[] };
    },
  });
}
export interface Provider {
  npi: string;
  name: string;
  credential: string;
  address: string;
  phone: string;
  taxonomy: string;
}
export async function fetchNpi(
  q: string,
  type = "individual",
  limit = 25,
): Promise<{ total: number; rows: Provider[] }> {
  if (!q.trim()) return { total: 0, rows: [] };
  const kind = type === "organization" ? "npi_org" : "npi_idv";
  const fields = [
    "NPI",
    "name.full",
    ...(type === "organization" ? [] : ["name.credential"]),
    "addr_practice.full",
    "addr_practice.phone",
    "licenses.taxonomy.classification",
    ...(type === "organization" ? [] : ["licenses.taxonomy.state"]),
  ];
  const response = await fetch(
    `https://clinicaltables.nlm.nih.gov/api/${kind}/v3/search?terms=${encodeURIComponent(q)}&ef=${fields.join(",")}&maxList=${limit}`,
  );
  if (!response.ok) throw new Error("The public NPI registry is unavailable. Please try again.");
  const raw = (await response.json()) as [number, string[], Record<string, unknown[]>, unknown];
  const [total, codes, extras] = raw;
  const field = (key: string, i: number) => {
    const value = extras[key]?.[i];
    return Array.isArray(value) ? value.flat(Infinity).join(", ") : String(value ?? "");
  };
  return {
    total,
    rows: codes.map((code, i) => ({
      npi: field("NPI", i) || code,
      name: field("name.full", i),
      credential: field("name.credential", i),
      address: field("addr_practice.full", i),
      phone: field("addr_practice.phone", i),
      taxonomy: field("licenses.taxonomy.classification", i),
    })),
  };
}
export const npiOptions = (q: string, type: string, limit = 25) =>
  queryOptions({
    queryKey: ["npi", q, type, limit],
    queryFn: () => fetchNpi(q, type, limit),
    staleTime: 300000,
  });
