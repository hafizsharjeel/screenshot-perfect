import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, Phone, ShieldCheck, TriangleAlert, Building2 } from "lucide-react";
import { reportOptions, npiOptions, meta, money, number } from "@/lib/care-data";
import {
  ConnectionNote,
  Stars,
  ProviderCard,
  PageError,
  Missing,
  useComparison,
} from "@/components/care/shared";
import { Button } from "@/components/ui/button";
import { Suspense } from "react";
export const Route = createFileRoute("/facility/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(reportOptions(params.slug)),
  head: ({ loaderData }) =>
    meta(
      loaderData?.facility.name ?? "Facility transparency report",
      `Public ratings, nurse staffing, federal penalties, and inspection findings${loaderData ? " for " + loaderData.facility.name : ""}.`,
    ),
  component: FacilityPage,
  errorComponent: PageError,
  notFoundComponent: Missing,
});
function Organization({ name, state }: { name: string; state: string }) {
  const { data } = useSuspenseQuery(npiOptions(`${name} ${state}`, "organization", 3));
  const first = data.rows[0];
  return first ? (
    <>
      <p className="mb-3 text-xs text-muted-foreground">
        Possible organization match — verify name and practice address.
      </p>
      <ProviderCard p={first} />
    </>
  ) : (
    <p className="text-sm text-muted-foreground">No matching organization NPI found.</p>
  );
}
function FacilityPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(reportOptions(slug));
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const { selected, toggle } = useComparison();
  if (!data)
    return (
      <main className="wrap section min-h-[600px]">
        <h1 className="page-title mb-8">Facility transparency report</h1>
        <ConnectionNote />
      </main>
    );
  const { facility: f, penalties, deficiencies } = data;
  const selectedHere = selected.some((x) => x.ccn === f.ccn);
  const list = deficiencies.filter(
    (d) =>
      (!category || d.category === category) &&
      `${d.description} ${d.deficiency_tag}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <main className="wrap section">
      <div className="eyebrow">
        <ShieldCheck className="size-3.5" />
        Facility transparency report
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-5">
        <h1 className="page-title max-w-3xl">{f.name}</h1>
        <Button disabled={!selectedHere && selected.length >= 3} onClick={() => toggle(f)}>
          {selectedHere ? "Remove from comparison" : "Compare facility"}
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <span className="flex gap-2">
          <MapPin className="size-4" />
          {f.address}, {f.city}, {f.state} {f.zip}
        </span>
        <span className="flex gap-2">
          <Phone className="size-4" />
          {f.phone}
        </span>
        <span className="flex gap-2">
          <Building2 className="size-4" />
          {number(f.beds)} beds
        </span>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {f.ownership_type} · CCN {f.ccn} · Updated{" "}
        {f.updated_at ? new Date(f.updated_at).toLocaleDateString("en-US") : "Not reported"}
      </p>
      {(f.abuse_icon || f.changed_ownership_last_12m) && (
        <div className="mt-7 flex gap-4 rounded-lg border border-destructive/20 bg-alert-soft p-5">
          <TriangleAlert className="size-6 shrink-0 text-destructive" />
          <div>
            <h2 className="text-destructive">Important safety & ownership notices</h2>
            {f.abuse_icon && (
              <p className="mt-2 text-sm">This facility has a reported abuse citation.</p>
            )}
            {f.changed_ownership_last_12m && (
              <p className="mt-2 text-sm">Ownership changed within the last 12 months.</p>
            )}
          </div>
        </div>
      )}
      <section className="mt-9">
        <h2 className="section-title">Four pillars of quality</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: "Overall rating", value: f.overall_rating },
            { name: "Health inspections", value: f.health_inspection_rating },
            { name: "Staffing", value: f.staffing_rating },
            { name: "Quality measures", value: f.quality_measure_rating },
          ].map((r) => (
            <div className="metric" key={r.name}>
              <p className="text-sm text-muted-foreground">{r.name}</p>
              <p className="my-3 text-3xl font-bold tabular-nums">
                {r.value ?? "—"}
                <span className="ml-1 text-sm font-normal text-muted-foreground">/ 5</span>
              </p>
              <Stars rating={r.value} />
              <div className="report-progress">
                <span className={`rating-${r.value}`} />
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-10">
        <h2 className="section-title">Staffing & turnover</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "RN hours / resident / day", value: f.rn_hours_per_resident_day },
            { label: "Total nurse hours / day", value: f.total_nurse_hours_per_day },
            { label: "Weekend nurse hours / day", value: f.weekend_nurse_hours_per_day },
            { label: "Nurse turnover", value: f.nurse_turnover_pct, suffix: "%" },
          ].map((m) => (
            <div className="metric" key={m.label}>
              <p className="text-xs text-muted-foreground">{m.label}</p>
              <p className="mt-3 text-3xl font-bold tabular-nums">
                {m.value == null ? "—" : number(m.value)}
                {m.suffix}
              </p>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-10">
        <div className="flex flex-wrap justify-between gap-3">
          <h2 className="section-title">Federal fines history</h2>
          <span className="font-bold text-destructive">
            {money(f.total_fines_amount)} total · {f.total_fines_count} fines
          </span>
        </div>
        <div className="mt-5 divide-y rounded-lg border bg-card">
          {penalties.length ? (
            penalties.map((p) => (
              <div className="flex flex-wrap justify-between gap-3 p-5" key={p.id}>
                <div>
                  <h3 className="text-sm">{p.penalty_type}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{p.penalty_date}</p>
                </div>
                <span className="font-bold tabular-nums text-destructive">
                  {money(p.fine_amount)}
                </span>
              </div>
            ))
          ) : (
            <p className="p-5 text-sm text-muted-foreground">No federal penalties reported.</p>
          )}
        </div>
      </section>
      <section className="mt-10">
        <h2 className="section-title">Inspection violations</h2>
        <div className="my-5 flex flex-wrap gap-3">
          <input
            className="input flex-1"
            aria-label="Search inspection violations"
            placeholder="Search inspection findings"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            className="input w-auto max-w-full"
            aria-label="Filter violation category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {Array.from(new Set(deficiencies.map((d) => d.category))).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">{list.length} inspection findings</p>
        <div className="space-y-4">
          {list.map((d) => (
            <article className="facility-card" key={d.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                  {d.survey_date} · {d.deficiency_tag}
                </span>
                <span className="pill caution">Scope / severity {d.scope_severity}</span>
              </div>
              <h3 className="mt-3 text-sm">{d.category}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{d.description}</p>
            </article>
          ))}
          {!list.length && (
            <p className="text-sm text-muted-foreground">No matching inspection violations.</p>
          )}
        </div>
      </section>
      <section className="mt-10 max-w-2xl">
        <h2 className="section-title mb-5">Organization NPI record</h2>
        <ClientOnly
          fallback={
            <p className="text-muted-foreground">Checking the public organization registry…</p>
          }
        >
          <Suspense
            fallback={
              <p className="text-muted-foreground">Checking the public organization registry…</p>
            }
          >
            <Organization name={f.name} state={f.state} />
          </Suspense>
        </ClientOnly>
      </section>
    </main>
  );
}
