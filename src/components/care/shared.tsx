import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { Link, useLocation, type ErrorComponentProps } from "@tanstack/react-router";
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
  Search,
  BookOpen,
  Download,
  Share2,
  Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { money, number, canCompare, SITE_URL, type Facility, type Provider } from "@/lib/care-data";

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

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

function drawCareAuditLogo(ctx: CanvasRenderingContext2D, x: number, y: number) {
  // Purple rounded square background
  const boxSize = 34;
  ctx.fillStyle = "#4f46e5";
  ctx.beginPath();
  ctx.roundRect(x, y, boxSize, boxSize, 8);
  ctx.fill();

  // White ShieldCheck icon inside the box
  ctx.save();
  ctx.translate(x + 6, y + 6);
  ctx.scale(0.92, 0.92);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(20, 13);
  ctx.bezierCurveTo(20, 18, 16.5, 20.5, 12.34, 21.95);
  ctx.quadraticCurveTo(12, 22.05, 11.66, 21.95);
  ctx.bezierCurveTo(7.5, 20.5, 4, 18, 4, 13);
  ctx.lineTo(4, 6);
  ctx.quadraticCurveTo(4, 5.2, 5, 5);
  ctx.bezierCurveTo(7, 5, 9.5, 3.8, 11.24, 2.28);
  ctx.quadraticCurveTo(12, 1.8, 12.76, 2.28);
  ctx.bezierCurveTo(14.51, 3.81, 17, 5, 19, 5);
  ctx.quadraticCurveTo(20, 5.2, 20, 6);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(9, 12);
  ctx.lineTo(11, 14);
  ctx.lineTo(15, 10);
  ctx.stroke();
  ctx.restore();

  // "Care" + "Audit" text
  const textX = x + boxSize + 10;
  const textY = y + 25;
  ctx.font = "800 22px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#0f172a";
  ctx.fillText("Care", textX, textY);

  const careW = ctx.measureText("Care").width;
  ctx.fillStyle = "#4f46e5";
  ctx.fillText("Audit", textX + careW, textY);

  // "USA" pill badge
  const auditW = ctx.measureText("Audit").width;
  const badgeX = textX + careW + auditW + 8;
  const badgeY = y + 8;
  const badgeW = 38;
  const badgeH = 20;

  ctx.fillStyle = "#ede9fe";
  ctx.strokeStyle = "rgba(79, 70, 229, 0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#4f46e5";
  ctx.font = "800 10px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("USA", badgeX + badgeW / 2, badgeY + 13.5);
  ctx.textAlign = "left";
}

function downloadComparisonImage(selected: Facility[]) {
  const cols = selected.length;
  const labelColW = 280;
  const valueColW = cols === 2 ? 290 : 250;
  const padX = 40;
  const tableW = labelColW + valueColW * cols;
  const width = tableW + padX * 2;

  const headerH = 134;
  const tableHeadH = 68;
  const rowH = 48;
  const tableH = tableHeadH + metrics.length * rowH;
  const footerH = 74;
  const height = headerH + tableH + footerH + 24;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = "#f8f7fc";
  ctx.fillRect(0, 0, width, height);

  // Top accent bar
  ctx.fillStyle = "#4f46e5";
  ctx.fillRect(0, 0, width, 6);

  // Exact CareAudit USA Logo
  drawCareAuditLogo(ctx, padX, 24);

  // Right-side tag in header
  ctx.fillStyle = "#64748b";
  ctx.font = "700 11px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("PUBLIC CMS DATA  ·  COMPARISON REPORT", width - padX, 45);
  ctx.textAlign = "left";

  // Title & subtitle
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 26px system-ui, -apple-system, sans-serif";
  ctx.fillText("Side-by-side care comparison", padX, 94);

  ctx.fillStyle = "#64748b";
  ctx.font = "400 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    "Best reported values are highlighted. Ratings are not a guarantee of quality.",
    padX,
    116,
  );

  // Table card
  const tableX = padX;
  const tableY = headerH;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, tableW, tableH, 12);
  ctx.fill();
  ctx.stroke();

  // Table header row background
  ctx.fillStyle = "#f1f0fb";
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, tableW, tableHeadH, [12, 12, 0, 0]);
  ctx.fill();

  // Column headers
  ctx.fillStyle = "#475569";
  ctx.font = "700 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("Measure", tableX + 18, tableY + 40);

  selected.forEach((f, idx) => {
    const cx = tableX + labelColW + idx * valueColW + 14;
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 13px system-ui, -apple-system, sans-serif";
    const lines = wrapCanvasText(ctx, f.name, valueColW - 28);
    lines.forEach((l, li) => {
      ctx.fillText(l, cx, tableY + (lines.length === 1 ? 40 : 30 + li * 17));
    });
  });

  // Rows
  metrics.forEach((m, rIdx) => {
    const ry = tableY + tableHeadH + rIdx * rowH;

    // Divider
    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(tableX, ry);
    ctx.lineTo(tableX + tableW, ry);
    ctx.stroke();

    // Label
    ctx.fillStyle = "#334155";
    ctx.font = "500 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(m.label, tableX + 18, ry + 29);

    const values = selected.map((f) => Number(f[m.key]));
    const best = m.low ? Math.min(...values) : Math.max(...values);

    selected.forEach((f, cIdx) => {
      const cellX = tableX + labelColW + cIdx * valueColW;
      const isBest = Number(f[m.key]) === best;

      if (isBest) {
        ctx.fillStyle = "#ede9fe";
        ctx.fillRect(cellX, ry + 1, valueColW - (cIdx === cols - 1 ? 1 : 0), rowH - 2);
      }

      const text = f[m.key] == null ? "Not reported" : (m.format ?? number)(Number(f[m.key]));
      ctx.fillStyle = isBest ? "#3730a3" : "#475569";
      ctx.font = isBest
        ? "700 13px system-ui, -apple-system, sans-serif"
        : "400 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(text, cellX + 14, ry + 29);
    });
  });

  // Branded Footer with Link
  const fy = tableY + tableH + 22;
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 14px system-ui, -apple-system, sans-serif";
  ctx.fillText("Compare nursing homes & federal fines free at:", padX, fy + 22);

  ctx.fillStyle = "#4f46e5";
  ctx.font = "800 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("https://careauditusa.com", padX, fy + 44);

  const dateStr = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  ctx.fillStyle = "#64748b";
  ctx.font = "500 12px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`Source: CMS Care Compare  ·  ${dateStr}`, width - padX, fy + 34);
  ctx.textAlign = "left";

  const link = document.createElement("a");
  link.download = `careaudit-comparison-${Date.now()}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function Shell({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false);
  const [selected, setSelected] = useState<Facility[]>([]);
  const [open, setOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
const { pathname } = useLocation();
  const isSearchPage = pathname.startsWith("/search");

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

  const shareText = `Compare nursing homes: ${selected.map((f) => f.name).join(" vs ")} — see official CMS ratings, staffing & federal fines on CareAudit USA: ${SITE_URL}`;
  const shareUrl = SITE_URL;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  }

  function handleDownload() {
    downloadComparisonImage(selected);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2000);
  }

  return (
    <ComparisonContext.Provider value={{ selected, toggle }}>
      <header className="navbar">
        <div className="wrap flex h-full items-center justify-between gap-4">
          <Link to="/" className="brand" aria-label="CareAudit USA home">
            <ShieldCheck className="brand-mark size-10" />
            <div className="flex items-center tracking-tight">
              <strong className="font-extrabold text-foreground">Care</strong>
              <strong className="font-extrabold text-primary">Audit</strong>
              <span className="ml-1.5 rounded-md border border-primary/25 bg-accent px-1.5 py-0.5 text-[11px] font-extrabold tracking-widest text-primary uppercase">
                USA
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-2 lg:flex">
            <Link
              to="/search"
              activeProps={{ className: "!bg-accent !text-primary" }}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[15px] font-bold text-foreground transition-colors hover:bg-accent hover:text-primary"
            >
              <Building2 className="size-4 text-primary" />
              Find a facility
            </Link>
            <Link
              to="/npi-lookup"
              activeProps={{ className: "!bg-accent !text-primary" }}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[15px] font-bold text-foreground transition-colors hover:bg-accent hover:text-primary"
            >
              <Search className="size-4 text-primary" />
              NPI lookup
              <ArrowUpRight className="size-3.5 text-primary" />
            </Link>
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-accent/75 px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="size-3.5" />
              Public data. Clear answers.
            </span>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={theme}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
            <Button asChild className="hidden font-bold shadow-sm sm:inline-flex">
              <Link to="/guides">
                <BookOpen className="size-4" />
                Guides
              </Link>
            </Button>
            <Button
              asChild
              size="icon"
              variant="ghost"
              className="sm:hidden"
              title="Guides"
              aria-label="Guides"
            >
              <Link to="/guides">
                <BookOpen />
              </Link>
            </Button>
            <Button
              asChild
              size="icon"
              variant="ghost"
              className="lg:hidden"
              title={isSearchPage ? "NPI lookup" : "Find a facility"}
              aria-label={isSearchPage ? "NPI lookup" : "Find a facility"}
            >
              <Link to={isSearchPage ? "/npi-lookup" : "/search"}>
                {isSearchPage ? <Search /> : <Building2 />}
              </Link>
            </Button>
          </div>
        </div>
      </header>
      {children}
      <footer className="footer">
        <div className="wrap">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link to="/" className="brand text-xl" aria-label="CareAudit USA home">
              <ShieldCheck className="size-6 text-primary" />
              <div className="flex items-center tracking-tight">
                <strong className="font-extrabold text-foreground">Care</strong>
                <strong className="font-extrabold text-primary">Audit</strong>
                <span className="ml-1.5 rounded border border-primary/25 bg-accent px-1.5 py-0.5 text-[10px] font-extrabold tracking-widest text-primary uppercase">
                  USA
                </span>
              </div>
            </Link>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-foreground/80"
            >
              <Link to="/npi-lookup" className="hover:text-primary">
                NPI Lookup
              </Link>
              <Link to="/guides" className="hover:text-primary">
                Guides
              </Link>
              <Link to="/about" className="hover:text-primary">
                About
              </Link>
              <Link to="/privacy" className="hover:text-primary">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-primary">
                Terms &amp; Disclaimer
              </Link>
              <Link to="/contact" className="hover:text-primary">
                Contact
              </Link>
            </nav>
          </div>
          <p className="mt-6 max-w-4xl text-xs leading-6 text-muted-foreground">
            CareAudit USA presents public data from CMS Care Compare and the NIH NLM / NPPES
            registries. Records may not reflect current conditions and do not constitute medical or
            legal advice. Verify information directly with the facility or provider.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-[11px] text-muted-foreground">
            <span>© 2026 CareAudit USA. All rights reserved.</span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" />
              Independent. Transparent. Public.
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

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-accent/40 p-3.5">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Share2 className="size-4 text-primary" />
              <span>
                Share this comparison — includes{" "}
                <strong className="text-foreground">careauditusa.com</strong> link
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={handleDownload}>
                {downloaded ? <Check className="size-3.5" /> : <Download className="size-3.5" />}
                {downloaded ? "Saved PNG" : "Download Image"}
              </Button>
              <Button size="sm" variant="outline" onClick={handleCopyLink}>
                {copiedLink ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
                {copiedLink ? "Copied!" : "Copy link"}
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  X
                </a>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Facebook
                </a>
              </Button>
            </div>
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
  const rating = f.overall_rating != null ? Number(f.overall_rating) : null;
  const zeroFines = !f.total_fines_amount || Number(f.total_fines_amount) === 0;

  const badgeClass = spotlight
    ? "pill danger"
    : rating == null
      ? "pill !bg-muted !text-muted-foreground"
      : rating >= 4
        ? "pill !bg-emerald-100 !text-emerald-800 dark:!bg-emerald-950/70 dark:!text-emerald-300"
        : rating === 3
          ? "pill caution"
          : "pill danger";

  return (
    <article className="facility-card flex flex-col justify-between transition-all duration-200 hover:border-primary/35 hover:shadow-md">
      <div>
        <div className="mb-4 flex justify-between gap-3">
          <span className={badgeClass}>
            {spotlight
              ? "Federal fine record"
              : rating == null
                ? "Not yet rated"
                : `${rating} / 5 overall`}{" "}
            {!spotlight && rating != null && <Star className="size-3 fill-current" />}
          </span>
          <Building2 className="size-5 text-muted-foreground" />
        </div>
        <Link
          to="/facility/$slug"
          params={{ slug: f.slug }}
          className="font-display text-base font-bold transition-colors hover:text-primary"
        >
          {f.name}
        </Link>
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-muted-foreground">
          <MapPin className="mt-0.5 size-3.5 shrink-0" />
          {f.address}, {f.city}, {f.state} {f.zip}
        </p>
        <div className="mt-5 border-t pt-4">
          <p className="text-[11px] text-muted-foreground">TOTAL FEDERAL FINES</p>
          <p
            className={`fine-amount mt-1 ${
              zeroFines ? "!text-emerald-600 dark:!text-emerald-400" : ""
            }`}
          >
            {money(f.total_fines_amount)}
          </p>
        </div>
        <div className="mt-4 flex justify-between gap-2 text-xs text-muted-foreground">
          <span>{number(f.total_deficiencies_count)} deficiencies</span>
          <span>{number(f.total_nurse_hours_per_day)} nurse hrs/day</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {f.abuse_icon && <span className="pill danger">Abuse citation</span>}
          {f.changed_ownership_last_12m && <span className="pill caution">New ownership</span>}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2.5 border-t pt-4">
        <Button
          asChild
          size="sm"
          className="group h-9 flex-1 bg-primary font-bold text-primary-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md"
        >
          <Link to="/facility/$slug" params={{ slug: f.slug }}>
            View full report
            <ArrowUpRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={active}
          disabled={!canCompare(selected, f)}
          onClick={() => toggle(f)}
          className={`h-9 shrink-0 font-semibold transition-all duration-200 hover:-translate-y-0.5 ${
            active
              ? "border-primary bg-accent text-primary shadow-xs hover:bg-accent/80"
              : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-accent hover:text-primary"
          }`}
        >
          {active ? <Check className="size-3.5" /> : <GitCompareArrows className="size-3.5" />}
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
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : JSON.stringify(error);

  return (
    <main className="wrap section">
      <h1 className="page-title">We couldn’t retrieve these records</h1>
      <p role="alert" className="mt-4 text-muted-foreground">
        {message}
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