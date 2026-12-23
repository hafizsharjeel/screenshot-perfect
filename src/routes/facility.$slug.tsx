import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { buildFacilityArticle } from "@/lib/facility-article";
import { useState, useEffect, Suspense } from "react";
import {
  MapPin,
  Phone,
  ShieldCheck,
  TriangleAlert,
  Building2,
  FileDown,
  Lock,
  CheckCircle2,
  KeyRound,
  Sparkles,
  ExternalLink,
  GitCompareArrows,
} from "lucide-react";
import { reportOptions, npiOptions, meta, money, number } from "@/lib/care-data";
import { downloadAuditPdf } from "@/lib/pdf-report";
import {
  ConnectionNote,
  Stars,
  ProviderCard,
  PageError,
  Missing,
  useComparison,
} from "@/components/care/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

// Jab traffic aa jaye aur wapas $19 paid mode on karna ho to ise false kar dena
const FREE_LAUNCH_MODE = true;

// Jab Polar.sh ya Paddle checkout link ready ho to .env mein VITE_PRO_CHECKOUT_URL dal dena
const PRO_CHECKOUT_URL = import.meta.env["VITE_PRO_CHECKOUT_URL"] || "";
const STORAGE_KEY = "careaudit_pro_key";

function isValidProKey(raw: string): boolean {
  const key = raw.trim().toUpperCase();
  if (!key) return false;
  if (key === "CA-TEST-PRO-2026") return true;
  return /^CA-PRO-[A-Z0-9-]{8,48}$/.test(key);
}

function formatFTag(rawTag: string | null | undefined): string {
  const clean = (rawTag || "").trim().replace(/^F-?/i, "").replace(/-+$/g, "").trim();
  return clean ? `F-${clean}` : "N/A";
}

export const Route = createFileRoute("/facility/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(reportOptions(params.slug)),
  head: ({ loaderData, params }) =>
    meta(
      loaderData?.facility.name ?? "Facility transparency report",
      `Public ratings, nurse staffing, federal penalties, and inspection findings${loaderData ? " for " + loaderData.facility.name : ""}.`,
      `/facility/${params.slug}`,
      { noindex: true },
    ),
  component: FacilityPage,
  errorComponent: PageError,
  notFoundComponent: Missing,
});

function Organization({ name, state }: { name: string; state: string }) {
  const { data } = useSuspenseQuery(
    npiOptions({ firstName: name, state, type: "organization", limit: 3 }),
  );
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

  // PDF & Pro Access Pass state
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadingTier, setDownloadingTier] = useState<"free" | "pro" | null>(null);
  const [proActive, setProActive] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [keyError, setKeyError] = useState("");
  const [checkoutNotice, setCheckoutNotice] = useState(false);

  useEffect(() => {
    if (FREE_LAUNCH_MODE) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlKey = (params.get("key") || params.get("license_key") || "").trim().toUpperCase();
      if (isValidProKey(urlKey)) {
        setProActive(true);
        setKeyInput(urlKey);
        localStorage.setItem(STORAGE_KEY, urlKey);
        setDownloadOpen(true);
        return;
      }

      const saved = localStorage.getItem(STORAGE_KEY) ?? "";
      if (isValidProKey(saved)) {
        setProActive(true);
        setKeyInput(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  if (!data)
    return (
      <main className="wrap section min-h-[600px]">
        <h1 className="page-title mb-8">Facility transparency report</h1>
        <ConnectionNote />
      </main>
    );

  const { facility: f, penalties, deficiencies } = data;
  const selectedHere = selected.some((x) => x.ccn === f.ccn);
  const finesTotal = Number(f.total_fines_amount) || 0;
  const zeroFines = finesTotal === 0;
  const hiddenCitations = Math.max(0, deficiencies.length - 1);
  const severeCount = deficiencies.filter((d) =>
    ["G", "H", "I", "J", "K", "L"].includes((d.scope_severity || "").trim().toUpperCase()),
  ).length;
  const hasModalAlerts = f.abuse_icon || finesTotal > 0 || severeCount > 0 || hiddenCitations > 0;

  const list = deficiencies.filter(
    (d) =>
      (!category || d.category === category) &&
      `${d.description} ${d.deficiency_tag}`.toLowerCase().includes(q.toLowerCase()),
  );

  const facilityArticle = buildFacilityArticle(f, penalties, deficiencies);

  async function handleDirectDownload(tier: "free" | "pro") {
    try {
      setDownloadingTier(tier);
      await downloadAuditPdf({
        facility: f,
        penalties,
        deficiencies,
        tier,
      });
      setDownloadOpen(false);
    } finally {
      setDownloadingTier(null);
    }
  }

  function handleActivateKey(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = keyInput.trim().toUpperCase();
    if (!isValidProKey(cleaned)) {
      setKeyError("Invalid key format. Paste the CA-PRO-... key from your checkout receipt.");
      return;
    }
    setKeyError("");
    setProActive(true);
    try {
      localStorage.setItem(STORAGE_KEY, cleaned);
    } catch {
      // Ignore storage write errors
    }
  }

  function handleRemoveKey() {
    setProActive(false);
    setKeyInput("");
    setKeyError("");
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  return (
    <main className="wrap section">
      <div className="eyebrow">
        <ShieldCheck className="size-3.5" />
        Facility transparency report
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title max-w-3xl">{f.name}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="lg"
            className="h-11 bg-primary px-5 font-bold text-primary-foreground shadow-md shadow-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/30"
            disabled={downloadingTier !== null}
            onClick={() =>
              FREE_LAUNCH_MODE ? void handleDirectDownload("pro") : setDownloadOpen(true)
            }
          >
            <FileDown className="size-4" />
            {downloadingTier !== null ? "Generating PDF..." : "Download PDF Report"}
            <span className="ml-1 rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase">
              {FREE_LAUNCH_MODE ? "Free" : "Free / Pro"}
            </span>
          </Button>
          <Button
            variant="outline"
            className="h-11 font-semibold"
            disabled={!selectedHere && selected.length >= 3}
            onClick={() => toggle(f)}
          >
            <GitCompareArrows className="size-4" />
            {selectedHere ? "Remove from comparison" : "Compare facility"}
          </Button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <span className="flex gap-2">
          <MapPin className="size-4 shrink-0" />
          {f.address}, {f.city}, {f.state} {f.zip}
        </span>
        <span className="flex gap-2">
          <Phone className="size-4 shrink-0" />
          {f.phone || "Phone not reported"}
        </span>
        <span className="flex gap-2">
          <Building2 className="size-4 shrink-0" />
          {number(f.beds)} beds
        </span>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {f.ownership_type || "Ownership not reported"} · CCN {f.ccn} · Updated{" "}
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
              <Stars rating={Number(r.value) || 0} />
              <div className="report-progress">
                <span className={r.value ? `rating-${r.value}` : "w-0"} />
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
                {m.value != null ? m.suffix : ""}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap justify-between gap-3">
          <h2 className="section-title">Federal fines history</h2>
          <span
            className={`font-bold ${
              zeroFines ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
            }`}
          >
            {money(f.total_fines_amount)} total · {f.total_fines_count ?? 0} fines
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
                  {d.survey_date} · {formatFTag(d.deficiency_tag)}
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

      <section className="mt-12 rounded-xl border bg-card p-6 sm:p-8">
        <h2 className="section-title">{facilityArticle.title}</h2>
        <div className="mt-6 space-y-6">
          {facilityArticle.sections.map((section) => (
            <div key={section.heading} className="space-y-2.5">
              <h3 className="text-base font-bold text-foreground">{section.heading}</h3>
              {section.paragraphs.map((paragraph, idx) => (
                <p key={idx} className="text-sm leading-7 text-muted-foreground">
                  {paragraph}
                </p>
              ))}
            </div>
          ))}
        </div>

        <div className="mt-8 border-t pt-6">
          <h3 className="text-base font-bold text-foreground">
            Frequently Asked Questions About {f.name}
          </h3>
          <div className="mt-4 divide-y rounded-lg border bg-background/50">
            {facilityArticle.faqs.map((faq) => (
              <div key={faq.question} className="p-4">
                <h4 className="text-sm font-semibold text-foreground">{faq.question}</h4>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
              </div>
            ))}
          </div>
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

      {/* Direct PDF Download & Pro Access Pass Modal (Active when FREE_LAUNCH_MODE = false) */}
      {!FREE_LAUNCH_MODE && (
        <Dialog open={downloadOpen} onOpenChange={setDownloadOpen}>
          <DialogContent className="max-w-2xl">
            <DialogTitle className="flex items-center gap-2 text-xl">
              <FileDown className="size-5 text-primary" />
              Download Facility Audit PDF
            </DialogTitle>
            <DialogDescription>
              Generates a formatted PDF dossier directly on your device — private, offline-ready, and
              formatted for family visits or legal review.
            </DialogDescription>

            {hasModalAlerts && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-foreground">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <span className="font-bold">Facility Record Summary: </span>
                  {[
                    f.abuse_icon ? "Active CMS abuse alert" : "",
                    finesTotal > 0 ? `${money(finesTotal)} in federal fines` : "",
                    severeCount > 0 ? `${severeCount} Harm/Jeopardy citation(s)` : "",
                    hiddenCitations > 0
                      ? `${hiddenCitations} additional citation(s) redacted in Free PDF`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  .
                </div>
              </div>
            )}

            <div className="mt-1 grid gap-4 sm:grid-cols-2">
              {/* Free Tier */}
              <div className="flex flex-col justify-between rounded-lg border bg-card p-5">
                <div>
                  <span className="pill">Free Edition</span>
                  <h3 className="mt-3 text-lg font-bold">Family Care Summary</h3>
                  <p className="mt-1 text-2xl font-extrabold">$0</p>
                  <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                      CMS 5-Star quality & staffing table
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                      Total federal fines & safety notices
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                      {deficiencies.length > 0
                        ? `1 inspection preview (${hiddenCitations} hidden)`
                        : "Clean inspection record summary"}
                    </li>
                  </ul>
                </div>
                <Button
                  variant="outline"
                  className="mt-6 w-full"
                  disabled={downloadingTier !== null}
                  onClick={() => handleDirectDownload("free")}
                >
                  <FileDown className="size-4" />
                  {downloadingTier === "free" ? "Generating PDF..." : "Download Free PDF"}
                </Button>
              </div>

              {/* Pro Legal Dossier Tier */}
              <div className="flex flex-col justify-between rounded-lg border-2 border-primary bg-accent/35 p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="pill">
                      <Sparkles className="size-3" /> Pro Legal Dossier
                    </span>
                    {proActive && (
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        Pass Active
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 text-lg font-bold">Full Audit & Legal File</h3>
                  <p className="mt-1 text-2xl font-extrabold">
                    $19{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      / 30-day unlimited pass
                    </span>
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                      0–100 Automated Risk Score & Benchmark Analysis
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                      All {deficiencies.length} F-Tags + Legal Severity Decoding
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                      Tour Questions & 42 CFR 483.10 Records Request
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                      5 Pre-Admission Contract Legal Protections
                    </li>
                  </ul>
                </div>

                {proActive ? (
                  <Button
                    className="mt-6 w-full"
                    disabled={downloadingTier !== null}
                    onClick={() => handleDirectDownload("pro")}
                  >
                    <FileDown className="size-4" />
                    {downloadingTier === "pro" ? "Generating Dossier..." : "Download Pro Legal PDF"}
                  </Button>
                ) : PRO_CHECKOUT_URL ? (
                  <Button asChild className="mt-6 w-full">
                    <a href={PRO_CHECKOUT_URL} target="_blank" rel="noreferrer">
                      Unlock 30-Day Pass — $19 <ExternalLink className="size-3.5" />
                    </a>
                  </Button>
                ) : (
                  <Button className="mt-6 w-full" onClick={() => setCheckoutNotice(true)}>
                    <Lock className="size-3.5" />
                    Unlock 30-Day Pass — $19
                  </Button>
                )}
              </div>
            </div>

            {checkoutNotice && !proActive && (
              <p className="rounded-md border border-primary/25 bg-accent px-3 py-2 text-xs text-foreground">
                Add your Polar.sh or Paddle checkout URL in <code>VITE_PRO_CHECKOUT_URL</code> to
                enable live $19 card/Apple Pay checkout.
              </p>
            )}

            {/* No-Login Access Pass Activation */}
            <div className="mt-2 rounded-lg border bg-muted/50 p-4">
              {proActive ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                    <KeyRound className="size-4" />
                    Pro Access Pass active on this browser ({keyInput})
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoveKey}
                    className="text-muted-foreground underline hover:text-foreground"
                  >
                    Deactivate key
                  </button>
                </div>
              ) : (
                <form onSubmit={handleActivateKey} className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    <KeyRound className="size-3.5 text-primary" />
                    Already purchased? Paste your Pro Access Key (Instant unlock)
                  </label>
                  <div className="flex gap-2">
                    <input
                      className="input h-9 text-xs uppercase"
                      placeholder="Paste key (e.g. CA-PRO-XXXX-XXXX)"
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                    />
                    <Button type="submit" size="sm" variant="secondary" className="h-9 shrink-0">
                      Activate
                    </Button>
                  </div>
                  {keyError && <p className="text-xs text-destructive">{keyError}</p>}
                </form>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </main>
  );
}