import { createClient } from "@supabase/supabase-js";
import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const SITE_URL = "https://careauditusa.com";

export const searchSchema = z.object({
  q: z.string().default(""),
  state: z.string().default(""),
  rating: z.coerce.number().min(0).max(5).catch(0).default(0),
  zero: z.preprocess((v) => v === true || v === "true", z.boolean()).default(false),
  safe: z.preprocess((v) => v === true || v === "true", z.boolean()).default(false),
  ownership: z.string().default(""),
  sort: z.string().default("featured"),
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

export const meta = (
  title: string,
  description: string,
  path?: string,
  options?: { noindex?: boolean },
) => {
  const cleanPath =
    path === undefined
      ? undefined
      : path === "/"
        ? "/"
        : `/${path.replace(/^\/+|\/+$/g, "")}`;
  const canonicalUrl = cleanPath ? `${SITE_URL}${cleanPath}` : undefined;

  return {
    meta: [
      { title: `${title} | CareAudit USA` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | CareAudit USA` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      ...(canonicalUrl ? [{ property: "og:url", content: canonicalUrl }] : []),
      { name: "twitter:card", content: "summary_large_image" },
      ...(options?.noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
    ],
    ...(canonicalUrl
      ? { links: [{ rel: "canonical", href: canonicalUrl }] }
      : {}),
  };
};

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
    sort: typeof s["sort"] === "string" ? s["sort"] : "featured",
    page: Math.max(0, Math.floor(Number(s["page"]) || 0)),
  };
}

interface ParsedSearch {
  raw: string;
  zip: string;
  stateCode: string;
  text: string;
}

function parseSearchInput(rawInput: string): ParsedSearch {
  let cleaned = rawInput
    .replace(/[()%]/g, " ")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return { raw: "", zip: "", stateCode: "", text: "" };

  let zip = "";
  const zipMatch = cleaned.match(/\b(\d{5})(?:-\d{4})?\b/);
  if (zipMatch?.[1]) {
    zip = zipMatch[1];
    cleaned = cleaned.replace(zipMatch[0], " ").replace(/\s+/g, " ").trim();
  }

  let stateCode = "";

  const sortedStates = [...states].sort((a, b) => b.name.length - a.name.length);
  for (const st of sortedStates) {
    const escaped = st.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const endRegex = new RegExp(`(?:^|\\s)${escaped}$`, "i");
    if (endRegex.test(cleaned)) {
      stateCode = st.code;
      cleaned = cleaned.replace(endRegex, "").trim();
      break;
    }
  }

  if (!stateCode && cleaned) {
    const tokens = cleaned.split(" ");
    const lastToken = (tokens[tokens.length - 1] ?? "").toUpperCase();
    if (lastToken.length === 2 && states.some((s) => s.code === lastToken)) {
      stateCode = lastToken;
      tokens.pop();
      cleaned = tokens.join(" ").trim();
    }
  }

  return { raw: rawInput.trim(), zip, stateCode, text: cleaned };
}

function buildFuzzyPattern(word: string): string | null {
  const letters = word.replace(/[^a-zA-Z]/g, "");
  if (letters.length < 4) return null;
  const deduped = letters.replace(/(.)\1+/g, "$1");
  const first = deduped[0] ?? letters[0];
  const tail = deduped.slice(-3);
  return `${first}%${tail}%`;
}

export function directoryOptions(f: Filters) {
  return queryOptions({
    queryKey: ["facilities", f],
    queryFn: async () => {
      const db = client();
      if (!db) return null;

      const parsed = parseSearchInput(f.q);
      const effectiveState = f.state || parsed.stateCode;
      const [a, b] = pageRange(f.page);

      const runQuery = async (opts: {
        zipExact?: string | undefined;
        zipPrefix?: string | undefined;
        state?: string | undefined;
        text?: string | undefined;
        fuzzyText?: string | undefined;
      }) => {
        let query = db.from("facilities").select("*", { count: "exact" });

        if (opts.zipExact) {
          query = query.eq("zip", opts.zipExact);
        } else if (opts.zipPrefix) {
          query = query.like("zip", `${opts.zipPrefix}%`);
        }

        if (opts.state) {
          query = query.eq("state", opts.state);
        }

        if (opts.text) {
          query = query.or(`name.ilike.%${opts.text}%,city.ilike.%${opts.text}%`);
        } else if (opts.fuzzyText) {
          query = query.or(`name.ilike.${opts.fuzzyText},city.ilike.${opts.fuzzyText}`);
        }

        if (f.rating) query = query.gte("overall_rating", f.rating);
        if (f.zero) query = query.eq("total_fines_amount", 0);
        if (f.safe) query = query.eq("abuse_icon", false);
        if (f.ownership) query = query.eq("ownership_type", f.ownership);

        if (f.sort === "featured") {
          query = query.order("name", { ascending: true });
        } else {
          const column =
            f.sort === "beds"
              ? "beds"
              : f.sort === "rating"
                ? "overall_rating"
                : "total_fines_amount";
          query = query.order(column, { ascending: f.sort === "low", nullsFirst: false });
        }

        const { data, count, error } = await query.order("ccn").range(a, b);
        if (error) throw error;
        return { rows: (data ?? []) as Facility[], count: count ?? 0 };
      };

      // Stage 1: Exact user query (ZIP + City + State)
      const primary = await runQuery({
        zipExact: parsed.zip || undefined,
        state: effectiveState || undefined,
        text: parsed.text || undefined,
      });

      if (primary.count > 0 || !parsed.raw) {
        return { ...primary, fallbackNote: null as string | null };
      }

      // Stage 2 (PRIORITY): City + State match ignoring mismatched ZIP (e.g. "brooklyn ny 10987" -> "Brooklyn, NY")
      if (parsed.text && parsed.zip) {
        const cityStateMatch = await runQuery({
          state: effectiveState || undefined,
          text: parsed.text,
        });
        if (cityStateMatch.count > 0) {
          const locLabel = [parsed.text, effectiveState].filter(Boolean).join(", ");
          return {
            ...cityStateMatch,
            fallbackNote: `No facilities found for ZIP ${parsed.zip} — showing all facilities in ${locLabel}.`,
          };
        }
      }

      // Stage 3: Typo / spelling tolerance on City + State (e.g. "brroklyn ny 10987" -> "Brooklyn, NY")
      if (parsed.text) {
        const fuzzy = buildFuzzyPattern(parsed.text);
        if (fuzzy) {
          const fuzzyRes = await runQuery({
            state: effectiveState || undefined,
            fuzzyText: fuzzy,
          });
          if (fuzzyRes.count > 0) {
            return {
              ...fuzzyRes,
              fallbackNote: `Showing closest matches for "${parsed.raw}".`,
            };
          }
        }
      }

      // Stage 4: Nearby ZIP prefixes (4-digit, then 3-digit metro area)
      if (parsed.zip) {
        const near4 = await runQuery({
          zipPrefix: parsed.zip.slice(0, 4),
          state: effectiveState || undefined,
        });
        if (near4.count > 0) {
          return {
            ...near4,
            fallbackNote: `No nursing homes directly inside ZIP ${parsed.zip} — showing nearby facilities in the ${parsed.zip.slice(0, 4)}x area.`,
          };
        }

        const near3 = await runQuery({
          zipPrefix: parsed.zip.slice(0, 3),
          state: effectiveState || undefined,
        });
        if (near3.count > 0) {
          return {
            ...near3,
            fallbackNote: `No nursing homes directly inside ZIP ${parsed.zip} — showing nearby facilities in the ${parsed.zip.slice(0, 3)}xx metro area.`,
          };
        }
      }

      // Stage 5: State-wide fallback when city/ZIP has 0 facilities
      if (effectiveState && (parsed.text || parsed.zip)) {
        const stateFallback = await runQuery({ state: effectiveState });
        if (stateFallback.count > 0) {
          const stateObj = states.find((s) => s.code === effectiveState);
          return {
            ...stateFallback,
            fallbackNote: `No facilities listed directly for "${parsed.raw}" — showing facilities across ${stateObj?.name ?? effectiveState}.`,
          };
        }
      }

      return { ...primary, fallbackNote: null as string | null };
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

export interface ProviderAddress {
  line1: string;
  line2: string;
  cityStateZip: string;
  phone: string;
  full: string;
}

export interface ProviderLicense {
  code: string;
  classification: string;
  primary: string;
  state: string;
  licenseNumber: string;
}

export interface Provider {
  npi: string;
  entityType: "Individual" | "Organization";
  name: string;
  credential: string;
  gender: string;
  soleProprietor: string;
  enumerationDate: string;
  lastUpdateDate: string;
  address: string;
  phone: string;
  taxonomy: string;
  mailing: ProviderAddress;
  practice: ProviderAddress;
  licenses: ProviderLicense[];
  pecosEnrolled: boolean | null;
}

export interface NpiQueryInput {
  q?: string;
  firstName?: string;
  lastName?: string;
  state?: string;
  type?: string;
  limit?: number;
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b([a-z])([a-z']*)/g, (_, first: string, rest: string) => {
      const full = first + rest;
      if (["ii", "iii", "iv"].includes(full)) return full.toUpperCase();
      return first.toUpperCase() + rest;
    });
}

async function checkPecosServerBatch(npis: string[]): Promise<Set<string> | null> {
  if (!npis.length) return new Set<string>();
  const db = client();
  if (!db) return null;
  const { data, error } = await db.from("pecos").select("npi").in("npi", npis);
  if (error) return null;
  return new Set((data ?? []).map((r: { npi: string | number }) => String(r.npi).trim()));
}

export const searchProvidersServer = createServerFn({ method: "POST" })
  .inputValidator((input: NpiQueryInput) => input)
  .handler(async ({ data }): Promise<{ total: number; rows: Provider[] }> => {
    const isOrg = data.type === "organization";
    const limit = data.limit ?? 25;
    const rawQ = (data.q ?? "").trim();
    const first = (data.firstName ?? "").trim();
    const last = (data.lastName ?? "").trim();
    const state = (data.state ?? "").trim().toUpperCase();

    if (!rawQ && !first && !last && !state) {
      return { total: 0, rows: [] };
    }

    const params = new URLSearchParams({
      version: "2.1",
      enumeration_type: isOrg ? "NPI-2" : "NPI-1",
      limit: String(limit),
    });

    if (/^\d{10}$/.test(rawQ)) {
      params.set("number", rawQ);
    } else if (first || last || state) {
      if (isOrg) {
        if (first) params.set("organization_name", `${first}*`);
      } else {
        if (first) params.set("first_name", `${first}*`);
        if (last) params.set("last_name", `${last}*`);
      }
      if (/^[A-Z]{2}$/.test(state)) params.set("state", state);
    } else if (rawQ) {
      const parts = rawQ.split(/\s+/);
      if (isOrg) {
        params.set("organization_name", `${rawQ}*`);
      } else if (parts.length === 1) {
        params.set("last_name", `${parts[0]}*`);
      } else {
        params.set("first_name", `${parts[0]}*`);
        params.set("last_name", `${parts[1]}*`);
        if (parts[2] && /^[A-Za-z]{2}$/.test(parts[2])) {
          params.set("state", parts[2].toUpperCase());
        }
      }
    }

    const res = await fetch(`https://npiregistry.cms.hhs.gov/api/?${params.toString()}`);
    if (!res.ok) {
      throw new Error("The official CMS NPPES registry is unavailable. Please try again.");
    }

    const json = (await res.json()) as {
      result_count?: number;
      results?: Array<{
        number?: string;
        basic?: Record<string, string | undefined>;
        addresses?: Array<Record<string, string | undefined>>;
        taxonomies?: Array<{
          code?: string;
          desc?: string;
          primary?: boolean;
          state?: string;
          license?: string;
        }>;
      }>;
    };

    const results = json.results ?? [];

    const formatAddr = (addr?: Record<string, string | undefined>): ProviderAddress => {
      if (!addr) {
        return { line1: "", line2: "", cityStateZip: "", phone: "", full: "" };
      }
      const line1 = addr["address_1"] ?? "";
      const line2 = addr["address_2"] ?? "";
      const city = addr["city"] ?? "";
      const st = addr["state"] ?? "";
      const zip = addr["postal_code"] ?? "";
      const cityStateZip = [city, [st, zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
      const full = [line1, line2, cityStateZip].filter(Boolean).join(", ");
      return {
        line1,
        line2,
        cityStateZip,
        phone: addr["telephone_number"] ?? "",
        full,
      };
    };

    const baseRows = results.map((item) => {
      const basic = item.basic ?? {};
      const npi = String(item.number ?? "");
      const rawIndividual = [basic["first_name"], basic["middle_name"], basic["last_name"]]
        .filter(Boolean)
        .join(" ")
        .trim();
      const fullName = isOrg
        ? (basic["organization_name"] ?? "").trim()
        : toTitleCase(rawIndividual);

      const practiceRaw =
        item.addresses?.find((a) => a["address_purpose"] === "LOCATION") ?? item.addresses?.[0];
      const mailingRaw =
        item.addresses?.find((a) => a["address_purpose"] === "MAILING") ?? practiceRaw;

      const practice = formatAddr(practiceRaw);
      const mailing = formatAddr(mailingRaw);

      const licenses: ProviderLicense[] = (item.taxonomies ?? []).map((t) => ({
        code: t.code ?? "",
        classification: t.desc ?? "",
        primary: t.primary ? "Yes" : "No",
        state: t.state ?? "",
        licenseNumber: t.license ?? "",
      }));

      const primaryTax = licenses.find((l) => l.primary === "Yes") ?? licenses[0];
      const g = basic["gender"] ?? "";
      const sp = basic["sole_proprietor"] ?? "";

      return {
        npi,
        entityType: (isOrg ? "Organization" : "Individual") as "Individual" | "Organization",
        name: fullName,
        credential: basic["credential"] ?? "",
        gender: g === "M" ? "Male" : g === "F" ? "Female" : g || "—",
        soleProprietor: sp === "YES" || sp === "Y" ? "Yes" : sp === "NO" || sp === "N" ? "No" : sp || "—",
        enumerationDate: basic["enumeration_date"] ?? "—",
        lastUpdateDate: basic["last_updated"] ?? "—",
        address: practice.full,
        phone: practice.phone,
        taxonomy: primaryTax?.classification ?? "",
        mailing,
        practice,
        licenses,
      };
    });

    const pecosSet = !isOrg ? await checkPecosServerBatch(baseRows.map((r) => r.npi)) : null;

    return {
      total: json.result_count ?? baseRows.length,
      rows: baseRows.map((r) => ({
        ...r,
        pecosEnrolled: !isOrg && pecosSet !== null ? pecosSet.has(r.npi) : null,
      })),
    };
  });

export const npiOptions = (input: NpiQueryInput) =>
  queryOptions({
    queryKey: ["npi", input],
    queryFn: () => searchProvidersServer({ data: input }),
    staleTime: 300000,
  });