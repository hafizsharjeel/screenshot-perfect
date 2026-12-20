import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { meta } from "@/lib/care-data";

export const Route = createFileRoute("/privacy")({
  head: () =>
    meta(
      "Privacy Policy | CareAudit USA",
      "Privacy Policy for CareAudit USA, including Google AdSense cookie disclosures, local browser storage, and user privacy rights.",
    "/privacy",
  ),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="wrap section">
      <div className="eyebrow">
        <ShieldCheck className="size-3.5" />
        Legal &amp; Compliance
      </div>

      <h1 className="page-title mt-4">Privacy Policy</h1>
      <p className="mt-2 text-xs text-muted-foreground">Effective Date: December 9, 2026</p>

      <div className="mt-8 max-w-3xl space-y-8 text-sm leading-7 text-muted-foreground">
        <section>
          <h2 className="section-title text-foreground">1. Overview &amp; No-Account Architecture</h2>
          <p className="mt-2">
            CareAudit USA (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;) respects your
            privacy. You can search nursing homes, view public inspection findings, and look up NPI
            records without creating an account or submitting personal identification.
          </p>
        </section>

        <section>
          <h2 className="section-title text-foreground">2. Information We Collect</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li>
              <strong className="text-foreground">Search &amp; Usage Logs:</strong> Standard
              non-identifying web server logs (such as IP address, browser type, referring page, and
              pages visited) used to maintain security, prevent abuse, and improve site performance.
            </li>
            <li>
              <strong className="text-foreground">Local Browser Storage:</strong> Features such as
              the side-by-side facility comparison list and Pro Access Pass activation key are
              stored locally in your browser&apos;s <code>localStorage</code> so you do not need a
              password or account.
            </li>
            <li>
              <strong className="text-foreground">Voluntary Communications:</strong> If you email us
              or submit a message via our Contact page, we receive your email address and message
              contents solely to respond to your inquiry.
            </li>
          </ul>
        </section>

        <section className="rounded-lg border bg-card p-5">
          <h2 className="section-title text-foreground">
            3. Google AdSense &amp; Third-Party Advertising Cookies
          </h2>
          <p className="mt-2">
            We use third-party advertising companies, including{" "}
            <strong className="text-foreground">Google AdSense</strong>, to serve ads when you
            visit CareAudit USA.
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s
              prior visits to this website or other websites on the internet.
            </li>
            <li>
              Google&apos;s use of advertising cookies enables it and its partners to serve ads to
              users based on their visit to CareAudit USA and/or other sites on the Internet.
            </li>
            <li>
              You may opt out of personalized advertising by visiting{" "}
              <a
                href="https://adssettings.google.com"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary underline"
              >
                Google Ads Settings
              </a>
              . Alternatively, you can opt out of a third-party vendor&apos;s use of cookies for
              personalized advertising by visiting{" "}
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary underline"
              >
                www.aboutads.info
              </a>
              .
            </li>
          </ul>
        </section>

        <section>
          <h2 className="section-title text-foreground">4. Payment Processing for Pro Reports</h2>
          <p className="mt-2">
            When you purchase a 30-day Pro Legal Dossier Pass, payment is processed securely by our
            authorized merchant of record (such as Polar.sh or Paddle). CareAudit USA does not
            collect, process, or store your credit card or bank account details on our servers.
            Generated PDF reports are compiled directly inside your web browser.
          </p>
        </section>

        <section>
          <h2 className="section-title text-foreground">
            5. California (CCPA/CPRA) &amp; International Privacy Rights
          </h2>
          <p className="mt-2">
            CareAudit USA does not sell personal information to data brokers. Residents of California
            and the European Economic Area (EEA) may manage cookie preferences through their browser
            settings or Google&apos;s ad preference tools listed above, and may contact us to request
            deletion of any direct email correspondence.
          </p>
        </section>

        <section>
          <h2 className="section-title text-foreground">6. Contact Us</h2>
          <p className="mt-2">
            For privacy inquiries, please reach out via our{" "}
            <Link to="/contact" className="font-semibold text-primary underline">
              Contact page
            </Link>{" "}
            or email{" "}
            <a
              href="mailto:support@careauditusa.com"
              className="font-semibold text-primary underline"
            >
              support@careauditusa.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}