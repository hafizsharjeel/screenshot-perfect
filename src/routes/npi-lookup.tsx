import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Search,
  UserRound,
  Building2,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Copy,
  Check,
  X,
  Phone,
  MapPin,
  Sparkles,
  FileCheck2,
  BadgeCheck,
  Stethoscope,
  ClipboardCheck,
  Hash,
  Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { npiOptions, meta, states, type Provider } from "@/lib/care-data";
import { PageError, Missing } from "@/components/care/shared";

interface NpiSearchParams {
  q?: string;
  first?: string;
  last?: string;
  state?: string;
  type?: string;
}

export const Route = createFileRoute("/npi-lookup")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): NpiSearchParams => ({
    ...(typeof s["q"] === "string" && s["q"] ? { q: s["q"] } : {}),
    ...(typeof s["first"] === "string" && s["first"] ? { first: s["first"] } : {}),
    ...(typeof s["last"] === "string" && s["last"] ? { last: s["last"] } : {}),
    ...(typeof s["state"] === "string" && s["state"] ? { state: s["state"] } : {}),
    ...(s["type"] === "organization" ? { type: "organization" } : {}),
  }),
  loaderDeps: ({ search }) => ({
    q: search.q ?? "",
    firstName: search.first ?? "",
    lastName: search.last ?? "",
    state: search.state ?? "",
    type: search.type ?? "individual",
  }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(npiOptions(deps)),
  head: () =>
    meta(
      "PECOS & NPI Provider Lookup",
      "Verify Medicare PECOS enrollment, NPI details, practice addresses, and state medical licenses.",
      "/npi-lookup",
    ),
  component: NpiPage,
  errorComponent: PageError,
  notFoundComponent: Missing,
});

const howToUse = [
  {
    step: "01",
    Icon: Search,
    title: "Choose Individual or Organization",
    description:
      "Select doctors and practitioners (NPI-1) or clinics and nursing homes (NPI-2), then enter a name, state, or exact 10-digit NPI number.",
  },
  {
    step: "02",
    Icon: BadgeCheck,
    title: "Check Medicare PECOS Status",
    description:
      "Instantly see whether an individual provider has an active Medicare PECOS ordering and referring enrollment record.",
  },
  {
    step: "03",
    Icon: FileCheck2,
    title: "Open the Full Credential Report",
    description:
      "Click any NPI number to view practice and mailing addresses, phone numbers, primary taxonomy codes, and state license numbers.",
  },
];

const npiFeatures = [
  {
    Icon: CheckCircle2,
    title: "Medicare PECOS Enrollment",
    description:
      "Verify active ordering and referring eligibility for Part B, DME, and HHA claims directly against the CMS PECOS file.",
  },
  {
    Icon: Database,
    title: "Live NPPES Registry Data",
    description:
      "Pulls real-time records straight from the official federal NPPES API with enumeration dates and last-updated timestamps.",
  },
  {
    Icon: ClipboardCheck,
    title: "Taxonomy & State Licenses",
    description:
      "Inspect primary and secondary medical specialties alongside state codes and official license numbers in one clean table.",
  },
  {
    Icon: MapPin,
    title: "Practice vs. Mailing Address",
    description:
      "Clearly separates physical practice locations from billing and mailing addresses, plus direct office phone numbers.",
  },
  {
    Icon: Stethoscope,
    title: "Doctors & Organizations",
    description:
      "Switch smoothly between individual clinicians (MD, DO, NP, PA) and healthcare organizations, clinics, or rehab facilities.",
  },
  {
    Icon: Hash,
    title: "Direct 10-Digit NPI Lookup",
    description:
      "Skip the name search—paste any 10-digit NPI number to jump straight to that provider's verified record and copy it in one click.",
  },
];

function normalizeStateInput(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (!clean) return "";
  const match = states.find(
    (s) => s.code.toLowerCase() === clean || s.name.toLowerCase() === clean,
  );
  return match ? match.code : raw.trim().toUpperCase();
}

function smartTitleCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b([a-z])([a-z']*)/g, (_, first: string, rest: string) => {
      const full = first + rest;
      if (["ii", "iii", "iv"].includes(full)) return full.toUpperCase();
      return first.toUpperCase() + rest;
    });
}

function formatProviderName(p: Provider): string {
  const rawName = (p.name || "").trim();
  const cred = (p.credential || "").trim();

  if (p.entityType !== "Individual") {
    return cred ? `${rawName}, ${cred}` : rawName;
  }

  let displayName = rawName;
  if (rawName.includes(",")) {
    const [lastPart, firstPart] = rawName
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (lastPart && firstPart) {
      const last = smartTitleCase(lastPart);
      const firstAndMiddle = smartTitleCase(firstPart);
      displayName = `${firstAndMiddle} ${last}`;
    }
  } else {
    displayName = smartTitleCase(rawName);
  }

  if (!cred) return displayName;

  const normName = displayName.replace(/[^a-z0-9]/gi, "").toLowerCase();
  const normCred = cred.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (normCred && normName.endsWith(normCred)) {
    return displayName;
  }

  return `${displayName}, ${cred}`;
}

function NpiPage() {
  const search = Route.useSearch();
  const type = search.type ?? "individual";
  const hasQuery = Boolean(search.q || search.first || search.last || search.state);

  const [firstName, setFirstName] = useState(search.first ?? "");
  const [lastName, setLastName] = useState(search.last ?? "");
  const [stateInput, setStateInput] = useState(search.state ?? "");
  const [npiInput, setNpiInput] = useState(search.q ?? "");
  const [selected, setSelected] = useState<Provider | null>(null);
  const [copied, setCopied] = useState(false);

  const navigate = useNavigate();
  const { data } = useSuspenseQuery(
    npiOptions({
      q: search.q ?? "",
      firstName: search.first ?? "",
      lastName: search.last ?? "",
      state: search.state ?? "",
      type,
    }),
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNpi = npiInput.trim();
    if (cleanNpi) {
      void navigate({
        to: "/npi-lookup",
        search: {
          q: cleanNpi,
          ...(type === "organization" ? { type } : {}),
        },
      });
      return;
    }

    const resolvedState = normalizeStateInput(stateInput);
    const f = firstName.trim();
    const l = lastName.trim();
    if (!f && !l && !resolvedState) return;

    void navigate({
      to: "/npi-lookup",
      search: {
        ...(f ? { first: f } : {}),
        ...(l && type !== "organization" ? { last: l } : {}),
        ...(resolvedState ? { state: resolvedState } : {}),
        ...(type === "organization" ? { type } : {}),
      },
    });
  };

  const copyNpi = (npi: string) => {
    void navigator.clipboard.writeText(npi);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <main className="wrap section min-h-[650px]">
      <div className="eyebrow">
        <ShieldCheck className="size-3.5" />
        Live CMS PECOS &amp; NPPES Registry
      </div>
      <h1 className="page-title mt-3">PECOS &amp; NPI Provider Verification</h1>
      <p className="section-subtitle">
        Check Medicare PECOS ordering/referring enrollment status, practice locations, and state licenses.
      </p>

      {/* Individual vs Organization Toggle */}
      <div className="mt-8 flex flex-wrap gap-3">
        {[
          { value: "individual", label: "Individuals (Doctors / Practitioners)", Icon: UserRound },
          { value: "organization", label: "Organizations / Facilities", Icon: Building2 },
        ].map((t) => (
          <Button
            key={t.value}
            variant={type === t.value ? "default" : "outline"}
            onClick={() => {
              const { type: _prevType, ...restSearch } = search;
              void navigate({
                to: "/npi-lookup",
                search: t.value === "organization" ? { ...restSearch, type: "organization" } : restSearch,
              });
            }}
          >
            <t.Icon className="size-4" />
            {t.label}
          </Button>
        ))}
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-sm"
      >
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {type === "organization" ? "Organization Name" : "First Name"}
            </label>
            <input
              className="input w-full"
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                if (npiInput) setNpiInput("");
              }}
              placeholder={type === "organization" ? "e.g. Mayo Clinic" : "e.g. Jijan"}
            />
          </div>

          {type !== "organization" && (
            <div className="md:col-span-4">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Last Name
              </label>
              <input
                className="input w-full"
                value={lastName}
                onChange={(e) => {
                  setLastName(e.target.value);
                  if (npiInput) setNpiInput("");
                }}
                placeholder="e.g. John"
              />
            </div>
          )}

          <div className={type === "organization" ? "md:col-span-8" : "md:col-span-4"}>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              State (Short or Full Name)
            </label>
            <input
              className="input w-full"
              value={stateInput}
              onChange={(e) => {
                setStateInput(e.target.value);
                if (npiInput) setNpiInput("");
              }}
              placeholder="e.g. TX or Texas"
            />
          </div>
        </div>

        <div className="my-4 flex items-center gap-3 text-xs font-semibold uppercase text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          OR SEARCH BY 10-DIGIT NPI
          <span className="h-px flex-1 bg-border" />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <input
              className="input w-full pl-10 font-mono"
              value={npiInput}
              onChange={(e) => setNpiInput(e.target.value)}
              placeholder="Enter 10-digit NPI number (e.g. 1487819652)"
            />
          </div>
          <Button type="submit" className="h-[42px] px-8">
            Search Registry
          </Button>
        </div>

        {/* Status Legend */}
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-4" /> Provider is PECOS enrolled.
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
            <XCircle className="size-4" /> Provider is NOT PECOS enrolled according to latest CMS file.
          </span>
          <span>• Click on the NPI number to pull up full details.</span>
        </div>
      </form>

      {/* Results List */}
      {hasQuery && (
        <div className="mt-8">
          <p className="mb-4 text-sm text-muted-foreground">
            {data.total.toLocaleString()} matching records
            {data.total > 25 ? " · Showing the first 25" : ""}
          </p>

          {data.rows.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {data.rows.map((p) => (
                <div
                  key={p.npi}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:border-primary/50"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-foreground">
                          {formatProviderName(p)}
                        </h3>
                        <p className="mt-0.5 text-sm font-medium text-primary">
                          {p.taxonomy || "Specialty not listed"}
                        </p>
                      </div>

                      {p.pecosEnrolled === true ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" /> PECOS Enrolled
                        </span>
                      ) : p.pecosEnrolled === false ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                          <XCircle className="size-3.5" /> Not PECOS Enrolled
                        </span>
                      ) : p.entityType === "Individual" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                          <AlertCircle className="size-3.5" /> PECOS Unavailable
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                      {p.address && (
                        <p className="flex items-start gap-1.5">
                          <MapPin className="mt-0.5 size-3.5 shrink-0" />
                          <span>{p.address}</span>
                        </p>
                      )}
                      {p.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="size-3.5 shrink-0" />
                          <span>{p.phone}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() => setSelected(p)}
                      className="font-mono text-sm font-bold text-primary underline underline-offset-4 hover:opacity-80"
                    >
                      NPI: {p.npi} → View Full Report
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="connection-note">
              No providers found. Try another name, state, or 10-digit NPI.
            </div>
          )}
        </div>
      )}

      {/* How to Use & Key Features (Shown before search so results stay clean) */}
      {!hasQuery && (
        <>
          <section className="mt-14">
            <div className="max-w-2xl">
              <div className="eyebrow">
                <Sparkles className="size-3.5" />
                How it works
              </div>
              <h2 className="section-title mt-3">Verify any provider in three steps.</h2>
              <p className="section-subtitle">
                Check Medicare enrollment and official credentials quickly—no account required.
              </p>
            </div>
            <div className="mt-7 grid gap-5 md:grid-cols-3">
              {howToUse.map((item) => (
                <div
                  key={item.step}
                  className="group flex flex-col rounded-xl border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <item.Icon className="size-5" />
                    </div>
                    <span className="text-2xl font-bold tracking-tight text-muted-foreground/30 tabular-nums">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold tracking-tight">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-14 border-t border-border pt-12">
            <div className="max-w-2xl">
              <div className="eyebrow">
                <ShieldCheck className="size-3.5" />
                Key features
              </div>
              <h2 className="section-title mt-3">Everything included in each lookup.</h2>
              <p className="section-subtitle">
                Built for patients, billing teams, credentialing specialists, and researchers.
              </p>
            </div>
            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {npiFeatures.map((feat) => (
                <div
                  key={feat.title}
                  className="flex flex-col rounded-xl border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <feat.Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold tracking-tight">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {feat.description}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Disclaimer */}
      <p className="mt-12 rounded-xl border border-border bg-muted/40 p-4 text-xs leading-relaxed text-muted-foreground">
        <strong>Disclaimer:</strong> PECOS enrollment indicates that the physician or non-physician practitioner is eligible to order and refer Part B, DME, and HHA claims in the Medicare program and has an active enrollment record in CMS PECOS. Data is retrieved live from official CMS PECOS and NPPES registries.
      </p>

      {/* Full Provider Report Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top PECOS Status Banner */}
            <div
              className={`flex items-center justify-between px-6 py-3.5 text-sm font-semibold ${
                selected.pecosEnrolled === false
                  ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                  : selected.pecosEnrolled === true
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-muted text-foreground"
              }`}
            >
              <span className="flex items-center gap-2">
                {selected.pecosEnrolled === false ? (
                  <>
                    <XCircle className="size-4" /> This provider is NOT PECOS enrolled.
                  </>
                ) : selected.pecosEnrolled === true ? (
                  <>
                    <CheckCircle2 className="size-4" /> This provider is PECOS enrolled.
                  </>
                ) : selected.entityType === "Individual" ? (
                  <>
                    <AlertCircle className="size-4" /> PECOS status temporarily unavailable from CMS.
                  </>
                ) : (
                  <>
                    <ShieldCheck className="size-4" /> Active NPPES Organization Record
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 hover:bg-black/10"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-5 p-6 text-sm">
              {/* Personal / Entity Information */}
              <section className="overflow-hidden rounded-xl border border-border">
                <div className="bg-muted/60 px-4 py-2 text-xs font-bold uppercase tracking-wider text-foreground">
                  {selected.entityType === "Individual" ? "Personal Information" : "Organization Information"}
                </div>
                <div className="divide-y divide-border px-4">
                  <Row label="Name" value={formatProviderName(selected)} />
                  {selected.entityType === "Individual" && (
                    <>
                      <Row label="Gender" value={selected.gender} />
                      <Row label="Sole Proprietor" value={selected.soleProprietor} />
                    </>
                  )}
                </div>
              </section>

              {/* NPI Information */}
              <section className="overflow-hidden rounded-xl border border-border">
                <div className="bg-muted/60 px-4 py-2 text-xs font-bold uppercase tracking-wider text-foreground">
                  NPI Information
                </div>
                <div className="divide-y divide-border px-4">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-muted-foreground">NPI</span>
                    <span className="flex items-center gap-2 font-mono font-bold">
                      {selected.npi}
                      <button
                        type="button"
                        onClick={() => copyNpi(selected.npi)}
                        className="rounded border border-border p-1 hover:bg-muted"
                        title="Copy NPI"
                      >
                        {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                      </button>
                    </span>
                  </div>
                  <Row label="Entity Type" value={selected.entityType} />
                  <Row label="Enumeration Date" value={selected.enumerationDate} />
                  <Row label="Last Update" value={selected.lastUpdateDate} />
                </div>
              </section>

              {/* Mailing & Practice Addresses */}
              <div className="grid gap-4 sm:grid-cols-2">
                <AddressBox title="Mailing Address" addr={selected.mailing} />
                <AddressBox title="Practice Address" addr={selected.practice} />
              </div>

              {/* Taxonomy & License Table */}
              <section className="overflow-hidden rounded-xl border border-border">
                <div className="bg-muted/60 px-4 py-2 text-xs font-bold uppercase tracking-wider text-foreground">
                  Taxonomy &amp; State License
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/30 text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5">Taxonomy</th>
                        <th className="px-4 py-2.5">Primary</th>
                        <th className="px-4 py-2.5">State</th>
                        <th className="px-4 py-2.5">License</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {selected.licenses.length ? (
                        selected.licenses.map((lic, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2.5">
                              <div className="font-mono font-semibold">{lic.code || "—"}</div>
                              <div className="text-muted-foreground">{lic.classification}</div>
                            </td>
                            <td className="px-4 py-2.5">{lic.primary}</td>
                            <td className="px-4 py-2.5 font-medium">{lic.state || "—"}</td>
                            <td className="px-4 py-2.5 font-mono">{lic.licenseNumber || "—"}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="px-4 py-2.5" colSpan={4}>
                            {selected.taxonomy || "No taxonomy details listed"}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground">{value || "—"}</span>
    </div>
  );
}

function AddressBox({ title, addr }: { title: string; addr: Provider["practice"] }) {
  return (
    <section className="overflow-hidden rounded-xl border border-border">
      <div className="bg-muted/60 px-4 py-2 text-xs font-bold uppercase tracking-wider text-foreground">
        {title}
      </div>
      <div className="divide-y divide-border px-4 text-xs">
        <Row label="Line 1" value={addr.line1} />
        <Row label="Line 2" value={addr.line2} />
        <Row label="City / State / Zip" value={addr.cityStateZip} />
        <Row label="Phone" value={addr.phone} />
      </div>
    </section>
  );
}