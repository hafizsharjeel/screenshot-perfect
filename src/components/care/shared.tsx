import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { Link, type ErrorComponentProps } from "@tanstack/react-router";
import {
  ShieldCheck,
  Sun,
  Moon,
  ArrowUpRight,
  MapPin,
  Star,
  Copy,
  Check,
  Database,
  GitCompareArrows,
  X,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { money, number, canCompare, type Facility, type Provider } from "@/lib/care-data";
const ComparisonContext = createContext<{ selected: Facility[]; toggle: (f: Facility) => void }>({
  selected: [],
  toggle: () => {},
});
export const useComparison = () => useContext(ComparisonContext);
export const metrics: {
  label: string;
  key: keyof Facility;
  low?: boolean;
  format?: (n: number) => string;
}[] = [
  { label: "Overall rating", key: "overall_rating" },
  { label: "Health inspection rating", key: "health_inspection_rating" },
  { label: "Staffing rating", key: "staffing_rating" },
  { label: "Quality measure rating", key: "quality_measure_rating" },
  { label: "Total federal fines", key: "total_fines_amount", low: true, format: money },
  { label: "Health deficiencies", key: "total_deficiencies_count", low: true },
  { label: "RN hours / resident / day", key: "rn_hours_per_resident_day" },
  { label: "Total nurse hours / day", key: "total_nurse_hours_per_day" },
  { label: "Weekend nurse hours / day", key: "weekend_nurse_hours_per_day" },
  { label: "Nurse turnover", key: "nurse_turnover_pct", low: true, format: (n) => `${number(n)}%` },
];
export function Shell({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false);
  const [selected, setSelected] = useState<Facility[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const value = localStorage.getItem("careaudit-theme") === "dark";
    setDark(value);
    document.documentElement.classList.toggle("dark", value);
  }, []);
  function theme() {
    setDark(!dark);
    document.documentElement.classList.toggle("dark", !dark);
    localStorage.setItem("careaudit-theme", !dark ? "dark" : "light");
  }
  function toggle(f: Facility) {
    setSelected((prev) =>
      prev.some((x) => x.ccn === f.ccn)
        ? prev.filter((x) => x.ccn !== f.ccn)
        : prev.length < 3
          ? [...prev, f]
          : prev,
    );
  }
  return (
    <ComparisonContext.Provider value={{ selected, toggle }}>
      <header className="navbar">
        <div className="wrap flex h-full items-center justify-between gap-4">
          <Link to="/" className="brand" aria-label="CareAudit home">
            <ShieldCheck className="brand-mark size-10" />
            <span>
              Care<span className="text-primary">Audit</span>
              <span className="text-primary">.</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <Link to="/search" className="nav-link">
              Find a facility
            </Link>
            <Link to="/npi-lookup" className="nav-link">
              NPI lookup <ArrowUpRight className="size-3.5" />
            </Link>
            <span className="nav-link">
              <ShieldCheck className="size-4 text-primary" />
              Public data. Clear answers.
            </span>
          </nav>
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={theme}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
            <Button asChild className="hidden sm:inline-flex">
              <Link to="/search">
                Find care <ArrowUpRight />
              </Link>
            </Button>
            <Button
              asChild
              size="icon"
              variant="ghost"
              className="md:hidden"
              aria-label="Find a facility"
            >
              <Link to="/search">
                <Building2 />
              </Link>
            </Button>
          </div>
        </div>
      </header>
      {children}
      <footer className="footer">
        <div className="wrap">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link to="/" className="brand text-xl">
              <ShieldCheck className="size-6 text-primary" />
              CareAudit.
            </Link>
            <div className="flex gap-6 text-xs text-muted-foreground">
              <Link to="/search">Facility directory</Link>
              <Link to="/npi-lookup">NPI registry</Link>
              <span>Independent. Transparent. Public.</span>
            </div>
          </div>
          <p className="mt-6 max-w-4xl text-xs leading-6 text-muted-foreground">
            CareAudit presents public data from CMS Care Compare and the NIH NLM / NPPES registries.
            Records may not reflect current conditions and do not constitute medical or legal
            advice. Verify information directly with the facility or provider.
          </p>
          <div className="mt-5 flex justify-between border-t pt-4 text-[11px] text-muted-foreground">
            <span>© 2026 CareAudit. All rights reserved.</span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" />
              Built for informed care decisions
            </span>
          </div>
        </div>
      </footer>
      {selected.length > 0 && (
        <div className="comparison-tray">
          <GitCompareArrows className="size-5 shrink-0 text-primary" />
          <span>{selected.length} of 3 facilities selected</span>
          <Button disabled={selected.length < 2} onClick={() => setOpen(true)}>
            Compare selected
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Clear comparison"
            onClick={() => setSelected([])}
          >
            <X />
          </Button>
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="comparison-modal">
          <DialogTitle>Side-by-side care comparison</DialogTitle>
          <DialogDescription>
            Best reported values are highlighted. Ratings are not a guarantee of quality.
          </DialogDescription>
          <div className="overflow-x-auto">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Measure</th>
                  {selected.map((f) => (
                    <th key={f.ccn}>{f.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => {
                  const values = selected.map((f) => Number(f[m.key]));
                  const best = m.low ? Math.min(...values) : Math.max(...values);
                  return (
                    <tr key={m.key}>
                      <td>{m.label}</td>
                      {selected.map((f) => (
                        <td className={Number(f[m.key]) === best ? "best-value" : ""} key={f.ccn}>
                          {f[m.key] == null
                            ? "Not reported"
                            : (m.format ?? number)(Number(f[m.key]))}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </ComparisonContext.Provider>
  );
}
export function ConnectionNote() {
  return (
    <div className="connection-note">
      <Database className="size-8 shrink-0 text-primary" />
      <div>
        <h3 className="text-base">Facility records are not connected yet</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Verified facility reports will appear when the public data source is connected. No sample
          records are shown.
        </p>
        <Link
          to="/npi-lookup"
          className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary"
        >
          Search the live NPI registry <ArrowUpRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}
export function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={`size-3.5 ${i < rating ? "star fill-current" : "text-border"}`} />
      ))}
    </span>
  );
}
export function FacilityCard({ f, spotlight = false }: { f: Facility; spotlight?: boolean }) {
  const { selected, toggle } = useComparison();
  const active = selected.some((x) => x.ccn === f.ccn);
  return (
    <article className="facility-card">
      <div className="mb-4 flex justify-between gap-3">
        <span className={spotlight ? "pill danger" : "pill"}>
          {spotlight ? "Federal fine record" : `${f.overall_rating} / 5 overall`}{" "}
          {!spotlight && <Star className="size-3 fill-current" />}
        </span>
        <Building2 className="size-5 text-muted-foreground" />
      </div>
      <Link
        to="/facility/$slug"
        params={{ slug: f.slug }}
        className="font-display text-base font-bold hover:text-primary"
      >
        {f.name}
      </Link>
      <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-muted-foreground">
        <MapPin className="mt-0.5 size-3.5 shrink-0" />
        {f.address}, {f.city}, {f.state} {f.zip}
      </p>
      <div className="mt-5 border-t pt-4">
        <p className="text-[11px] text-muted-foreground">TOTAL FEDERAL FINES</p>
        <p className="fine-amount mt-1">{money(f.total_fines_amount)}</p>
      </div>
      <div className="mt-4 flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{number(f.total_deficiencies_count)} deficiencies</span>
        <span>{number(f.total_nurse_hours_per_day)} nurse hrs/day</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {f.abuse_icon && <span className="pill danger">Abuse citation</span>}
        {f.changed_ownership_last_12m && <span className="pill caution">New ownership</span>}
      </div>
      <div className="mt-4 flex items-center justify-between border-t pt-3">
        <Link
          to="/facility/$slug"
          params={{ slug: f.slug }}
          className="flex items-center gap-1 text-xs font-semibold text-primary"
        >
          View full report <ArrowUpRight className="size-3.5" />
        </Link>
        <Button
          variant={active ? "secondary" : "ghost"}
          size="sm"
          aria-pressed={active}
          disabled={!canCompare(selected, f)}
          onClick={() => toggle(f)}
        >
          <GitCompareArrows />
          {active ? "Selected" : "Compare"}
        </Button>
      </div>
    </article>
  );
}
export function CopyNpi({ npi }: { npi: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Copy NPI ${npi}`}
      title={failed ? "Unable to copy; select the NPI text" : copied ? "Copied" : "Copy NPI"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(npi);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setFailed(true);
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
    </Button>
  );
}
export function ProviderCard({ p }: { p: Provider }) {
  return (
    <article className="facility-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-md bg-accent p-3 text-primary">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <h3 className="text-base">{p.name}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {p.credential || "Registered organization / provider"}
            </p>
          </div>
        </div>
        <span className="pill">NPPES record</span>
      </div>
      <div className="my-4 flex items-center justify-between rounded-md bg-muted px-3 py-1">
        <span className="font-mono text-sm">NPI {p.npi}</span>
        <CopyNpi npi={p.npi} />
      </div>
      <p className="text-sm text-primary">{p.taxonomy || "Taxonomy not listed"}</p>
      <p className="mt-3 text-xs leading-6 text-muted-foreground">
        {p.address || "Address not listed"}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{p.phone || "Phone not listed"}</p>
    </article>
  );
}
export function PageError({ error }: ErrorComponentProps) {
  return (
    <main className="wrap section">
      <h1 className="page-title">We couldn’t retrieve these records</h1>
      <p role="alert" className="mt-4 text-muted-foreground">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <Button className="mt-5" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </main>
  );
}
export function Missing() {
  return (
    <main className="wrap section">
      <h1 className="page-title">Record not found</h1>
      <Link to="/search" className="text-primary">
        Return to facility search
      </Link>
    </main>
  );
}
