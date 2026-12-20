import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, TriangleAlert } from "lucide-react";
import { meta } from "@/lib/care-data";

export const Route = createFileRoute("/terms")({
  head: () =>
    meta(
      "Terms of Service & Disclaimer | CareAudit USA",
      "Terms of Service, public data accuracy disclosures, and medical/legal disclaimers for CareAudit USA.",
    "/terms",
  ),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="wrap section">
      <div className="eyebrow">
        <ShieldCheck className="size-3.5" />
        Terms &amp; Disclosures
      </div>

      <h1 className="page-title mt-4">Terms of Service &amp; Disclaimer</h1>
      <p className="mt-2 text-xs text-muted-foreground">Last Updated: December 9, 2026</p>

      <div className="mt-6 flex max-w-3xl gap-3.5 rounded-lg border border-destructive/25 bg-alert-soft p-5">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
        <div className="text-sm leading-6">
          <h2 className="font-bold text-destructive">No Medical, Clinical, or Legal Advice</h2>
          <p className="mt-1 text-foreground">
            All ratings, staffing metrics, inspection citations, risk scores, and downloadable PDF
            dossiers on CareAudit USA are provided strictly for general informational and research
            purposes. Nothing on this website constitutes medical advice, healthcare placement
            endorsement, or legal representation.
          </p>
        </div>
      </div>

      <div className="mt-8 max-w-3xl space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <h2 className="section-title text-foreground">1. Acceptance of Terms</h2>
          <p className="mt-2">
            By accessing or using CareAudit USA (<code>careauditusa.com</code>), you agree to be
            bound by these Terms of Service and our{" "}
            <Link to="/privacy" className="font-semibold text-primary underline">
              Privacy Policy
            </Link>
            . If you do not agree with these terms, please discontinue use of the website.
          </p>
        </section>

        <section>
          <h2 className="section-title text-foreground">2. Public Government Data Limitations</h2>
          <p className="mt-2">
            CareAudit USA republishes and organizes public records from the Centers for Medicare
            &amp; Medicaid Services (CMS) and the NIH NLM / NPPES NPI Registry. Government datasets
            contain reporting lag times and may not reflect recent corrective actions, pending
            appeals, or current facility conditions. You should independently verify all details
            with the facility administrator, licensed physicians, or a qualified elder-law attorney
            before making care or legal decisions.
          </p>
        </section>

        <section>
          <h2 className="section-title text-foreground">
            3. Pro Legal Dossier PDF &amp; 30-Day Access Pass
          </h2>
          <p className="mt-2">
            The optional Pro Legal Dossier ($19 for a 30-day pass) provides formatted PDF exports,
            automated benchmark calculations, and public regulatory reference templates (such as 42
            CFR 483.10 records request templates). Pro passes are licensed for personal, family, or
            individual client case review and may not be resold or redistributed commercially. If you
            experience any technical issue generating your PDF, contact support within 7 days for
            assistance or a refund.
          </p>
        </section>

        <section>
          <h2 className="section-title text-foreground">4. Acceptable Use</h2>
          <p className="mt-2">
            You agree not to use automated bots, scrapers, or bulk harvesting tools to overload our
            servers or extract our compiled database, and not to misrepresent CareAudit USA as a
            government agency.
          </p>
        </section>

        <section>
          <h2 className="section-title text-foreground">5. Limitation of Liability</h2>
          <p className="mt-2">
            CareAudit USA is provided &ldquo;as is&rdquo; without warranties of any kind, express or
            implied. To the fullest extent permitted by law, CareAudit USA and its operators shall
            not be liable for any direct, indirect, incidental, or consequential damages arising from
            reliance on public data displayed on this site.
          </p>
        </section>
      </div>
    </main>
  );
}