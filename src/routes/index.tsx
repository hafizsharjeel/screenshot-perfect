import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  ShieldCheck,
  Search,
  Building2,
  UserRound,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  FileWarning,
  ClipboardList,
  Activity,
  TriangleAlert,
  MapPin,
  Scale,
  BookOpen,
  Sparkles,
  CheckCircle2,
  FileSearch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { spotlightOptions, states, meta } from "@/lib/care-data";
import { ConnectionNote, FacilityCard, PageError, Missing } from "@/components/care/shared";
import garden from "@/assets/careaudit-garden.asset.json";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(spotlightOptions),
  head: () =>
    meta(
      "CareAudit — Clear facts. Better care.",
      "Explore nursing home ratings, federal fines, inspection records, and live NPI provider verification with CareAudit.",
      "/",
    ),
  component: Home,
  errorComponent: PageError,
  notFoundComponent: Missing,
});

const howItWorks = [
  {
    step: "01",
    Icon: Search,
    title: "Search any facility or provider",
    description:
      "Look up 14,681 CMS-certified nursing homes by name, city, state, or ZIP code—or verify doctors and staff via live NPI lookup.",
  },
  {
    step: "02",
    Icon: FileSearch,
    title: "Review safety & fine records",
    description:
      "Inspect official federal fines, deficiency citations, and public enforcement histories in one clean, easy-to-read report.",
  },
  {
    step: "03",
    Icon: CheckCircle2,
    title: "Compare & decide with confidence",
    description:
      "Put facilities side by side to spot patterns, check compliance, and choose safer care for your loved ones.",
  },
];

const features = [
  {
    Icon: FileWarning,
    title: "Federal Fine Audits",
    description:
      "See exact dollar amounts of reported CMS civil monetary penalties and spot facilities with repeated enforcement actions.",
    to: "/search",
    search: { sort: "high" },
    cta: "View highest fines",
  },
  {
    Icon: ClipboardList,
    title: "Inspection Citations",
    description:
      "Browse 316,000+ public inspection citations so you know what regulators actually found during on-site visits.",
    to: "/search",
    search: undefined,
    cta: "Explore records",
  },
  {
    Icon: BadgeCheck,
    title: "Live NPI Verification",
    description:
      "Verify healthcare providers directly against the official NPPES registry to confirm credentials and specialties.",
    to: "/npi-lookup",
    search: undefined,
    cta: "Run NPI lookup",
  },
  {
    Icon: Scale,
    title: "Side-by-Side Comparison",
    description:
      "Shortlist multiple nursing homes and compare their federal fines, citations, and key metrics together on one screen.",
    to: "/search",
    search: undefined,
    cta: "Compare facilities",
  },
  {
    Icon: MapPin,
    title: "50-State Coverage",
    description:
      "Drill down into local nursing homes across all 50 states plus Washington, DC using consistent national standards.",
    to: "/state/$stateCode",
    params: { stateCode: "CA" },
    cta: "Browse by state",
  },
  {
    Icon: BookOpen,
    title: "Plain-English Guides",
    description:
      "Understand CMS ratings, inspection terms, and what questions to ask during a facility tour before making a choice.",
    to: "/guides",
    search: undefined,
    cta: "Read guides",
  },
];

function Home() {
  const [tab, setTab] = useState("facility");
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { data } = useSuspenseQuery(spotlightOptions);

  return (
    <main>
      <section className="hero">
        <img
          className="hero-image"
          src={garden.url}
          alt="A nurse and an older resident walking together in a sunny care-home garden"
        />
        <div className="hero-wash" />
        <div className="wrap hero-content">
          <div className="eyebrow">
            <ShieldCheck className="size-4" />
            Healthcare transparency, made human
          </div>
          <h1>
            Clear facts.
            <br />
            Better care decisions.
          </h1>
          <p className="hero-description">
            Find the care your loved ones deserve. Explore nursing home quality, uncover safety
            records, and verify providers.
          </p>
          <div className="search-box">
            <div className="search-tabs">
              <Button
                variant="ghost"
                className={`tab ${tab === "facility" ? "active" : ""}`}
                onClick={() => setTab("facility")}
              >
                <Building2 />
                Nursing Homes & Rehab
              </Button>
              <Button
                variant="ghost"
                className={`tab ${tab === "npi" ? "active" : ""}`}
                onClick={() => setTab("npi")}
              >
                <UserRound />
                NPI Provider Lookup
              </Button>
            </div>
            <form
              className="flex items-center gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void navigate(
                  tab === "facility"
                    ? { to: "/search", search: { q } }
                    : { to: "/npi-lookup", search: { q } },
                );
              }}
            >
              <Search className="size-5 shrink-0 text-muted-foreground" />
              <input
                className="search-input"
                aria-label={tab === "facility" ? "Search nursing homes" : "Search providers"}
                placeholder={
                  tab === "facility"
                    ? "Enter a facility name, city, state, or ZIP code"
                    : "Enter a provider name, specialty, or NPI"
                }
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <Button type="submit" className="h-11 px-6">
                Search
                <ArrowRight />
              </Button>
            </form>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="mr-1 text-muted-foreground">Popular states:</span>
            {["CA", "TX", "FL", "NY", "PA", "OH", "IL"].map((code) => (
              <Button
                asChild
                variant="outline"
                size="sm"
                key={code}
                className="h-6 px-2 text-[11px]"
              >
                <Link to="/state/$stateCode" params={{ stateCode: code }}>
                  {code}
                </Link>
              </Button>
            ))}
          </div>
        </div>
      </section>

      <section className="trust-strip">
        <div className="wrap grid grid-cols-2 gap-x-5 lg:grid-cols-4">
          {[
            { Icon: Building2, value: "14,681", label: "CMS-certified facilities" },
            {
              Icon: FileWarning,
              value: "Federal fine audits",
              label: "Follow the financial record",
            },
            { Icon: ClipboardList, value: "316,000+", label: "Public inspection citations" },
            { Icon: BadgeCheck, value: "Live NPI verification", label: "Official NPPES registry" },
          ].map((s) => (
            <div className="trust-item" key={s.label}>
              <s.Icon className="trust-icon size-10 shrink-0" />
              <div>
                <p className="text-[15px] font-bold tabular-nums">{s.value}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section className="border-b bg-secondary/30">
        <div className="wrap section">
          <div className="max-w-2xl">
            <div className="eyebrow">
              <Sparkles className="size-3.5" />
              How CareAudit works
            </div>
            <h2 className="section-title mt-3">From question to clarity in three steps.</h2>
            <p className="section-subtitle">
              We turn scattered federal healthcare databases into straightforward reports you can
              actually understand and act on.
            </p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {howItWorks.map((item) => (
              <div
                key={item.step}
                className="group relative flex flex-col rounded-xl border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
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
        </div>
      </section>

      {/* Spotlight Section */}
      <section className="wrap section">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="eyebrow">
              <TriangleAlert className="size-3.5" />
              Accountability spotlight
            </div>
            <h2 className="section-title mt-3">The records worth a closer look.</h2>
            <p className="section-subtitle">
              Facilities with the highest reported federal fines. Know the full story before you
              choose.
            </p>
          </div>
          <Button asChild variant="link" className="px-0">
            <Link to="/search" search={{ sort: "high" }}>
              Explore all facilities
              <ArrowUpRight />
            </Link>
          </Button>
        </div>
        <div className="mt-7">
          {data ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((f) => (
                <FacilityCard key={f.ccn} f={f} spotlight />
              ))}
            </div>
          ) : (
            <ConnectionNote />
          )}
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Activity className="size-3.5" />
          Source: CMS Care Compare · Public federal enforcement records
        </p>
      </section>

      {/* Key Features Section */}
      <section className="border-t bg-background">
        <div className="wrap section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="eyebrow">
                <ShieldCheck className="size-3.5" />
                Platform features
              </div>
              <h2 className="section-title mt-3">Everything you need to vet care properly.</h2>
              <p className="section-subtitle">
                Public federal enforcement records, live provider checks, and practical comparison
                tools built for families and researchers.
              </p>
            </div>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => (
              <div
                key={feat.title}
                className="group flex flex-col justify-between rounded-xl border bg-card p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <feat.Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold tracking-tight">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {feat.description}
                  </p>
                </div>
                <div className="mt-5 pt-2">
                  <Button
                    asChild
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs font-medium text-primary"
                  >
                    {"params" in feat && feat.params ? (
                      <Link to="/state/$stateCode" params={feat.params}>
                        {feat.cta}
                        <ArrowUpRight className="ml-1 size-3.5" />
                      </Link>
                    ) : feat.search ? (
                      <Link to="/search" search={feat.search}>
                        {feat.cta}
                        <ArrowUpRight className="ml-1 size-3.5" />
                      </Link>
                    ) : (
                      <Link to={feat.to as "/search" | "/npi-lookup" | "/guides"}>
                        {feat.cta}
                        <ArrowUpRight className="ml-1 size-3.5" />
                      </Link>
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* States Section */}
      <section className="border-t bg-secondary/40">
        <div className="wrap section">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="eyebrow">
                <MapPin className="size-3.5" />
                Care, closer to home
              </div>
              <h2 className="section-title mt-3">Explore care in your state.</h2>
              <p className="section-subtitle">
                Local facilities. National standards. The information you need to make a confident
                choice.
              </p>
            </div>
            <span className="hidden text-xs text-muted-foreground sm:block">
              50 states + Washington, DC
            </span>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {states.map((s) => (
              <Link
                className="state-link"
                key={s.code}
                to="/state/$stateCode"
                params={{ stateCode: s.code }}
              >
                <span>{s.name}</span>
                <ArrowUpRight className="ml-1 size-3 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}