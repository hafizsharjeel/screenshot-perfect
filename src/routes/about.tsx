import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Database, Scale, FileCheck2, Building2 } from "lucide-react";
import { meta } from "@/lib/care-data";

export const Route = createFileRoute("/about")({
  head: () =>
    meta(
      "About CareAudit USA & Data Methodology",
      "Learn how CareAudit USA aggregates public CMS Care Compare nursing home ratings, staffing hours, federal penalties, and NPI records.",
   "/about",
   ),
  component: AboutPage,
});

function AboutPage() {
  return (
    <main className="wrap section">
      <div className="eyebrow">
        <ShieldCheck className="size-3.5" />
        About &amp; Methodology
      </div>

      <h1 className="page-title mt-4 max-w-3xl">
        Independent public transparency for senior care decisions
      </h1>
      <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
        CareAudit USA is an independent public data directory built to help families, caregivers,
        advocates, and healthcare professionals inspect federal nursing home records and provider
        credentials in plain language.
      </p>

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <section className="facility-card">
          <div className="flex items-center gap-2.5 text-primary">
            <Database className="size-5" />
            <h2 className="text-base font-bold text-foreground">Official Federal Data Sources</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Every facility report on CareAudit USA is compiled directly from publicly available U.S.
            government datasets, including the{" "}
            <strong className="text-foreground">
              Centers for Medicare &amp; Medicaid Services (CMS) Care Compare
            </strong>{" "}
            nursing home dataset and the{" "}
            <strong className="text-foreground">
              NIH National Library of Medicine / NPPES NPI Registry
            </strong>
            .
          </p>
        </section>

        <section className="facility-card">
          <div className="flex items-center gap-2.5 text-primary">
            <Scale className="size-5" />
            <h2 className="text-base font-bold text-foreground">100% Editorial Independence</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Nursing homes and healthcare corporations cannot pay to alter their CMS 5-Star ratings,
            hide inspection citations, remove federal fine histories, or manipulate search
            rankings. All facilities are indexed objectively using public regulatory records.
          </p>
        </section>

        <section className="facility-card">
          <div className="flex items-center gap-2.5 text-primary">
            <FileCheck2 className="size-5" />
            <h2 className="text-base font-bold text-foreground">What Each Audit Covers</h2>
          </div>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
            <li>• CMS Overall, Health Inspection, Staffing, and Quality Measure star ratings</li>
            <li>• Registered Nurse (RN) and total nursing hours per resident per day</li>
            <li>• Federal Civil Money Penalties (fines) and Medicare payment denials</li>
            <li>• Health &amp; safety inspection deficiencies (F-tags) and scope/severity codes</li>
          </ul>
        </section>

        <section className="facility-card">
          <div className="flex items-center gap-2.5 text-primary">
            <Building2 className="size-5" />
            <h2 className="text-base font-bold text-foreground">How CareAudit USA is Supported</h2>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Browsing all 14,600+ facility profiles, searching NPI records, comparing facilities, and
            downloading summary snapshots is free. To fund server infrastructure and data updates, we
            display clearly labeled advertisements and offer an optional Pro Legal Dossier PDF
            export.
          </p>
        </section>
      </div>

      <section className="mt-10 rounded-lg border bg-card p-6">
        <h2 className="section-title">Important Verification Notice</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Federal CMS datasets are updated periodically and may not reflect recent ownership
          transfers, corrected deficiencies, or current bed availability. Always verify current
          conditions directly with the facility, your state survey agency, or your local Long-Term
          Care Ombudsman. Read our{" "}
          <Link to="/terms" className="font-semibold text-primary underline">
            Terms &amp; Disclaimer
          </Link>{" "}
          or{" "}
          <Link to="/contact" className="font-semibold text-primary underline">
            contact our team
          </Link>{" "}
          for questions.
        </p>
      </section>
    </main>
  );
}