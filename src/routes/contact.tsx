import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ShieldCheck, Mail, Clock, CheckCircle2, Info } from "lucide-react";
import { meta } from "@/lib/care-data";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/contact")({
  head: () =>
    meta(
      "Contact Us | CareAudit USA",
      "Contact CareAudit USA for support, Pro Legal Dossier assistance, press inquiries, or questions about federal CMS nursing home records.",
   "/contact",
   ),
  component: ContactPage,
});

function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("General Question");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !message.trim()) return;
    setSubmitted(true);
  }

  return (
    <main className="wrap section">
      <div className="eyebrow">
        <ShieldCheck className="size-3.5" />
        Support &amp; Inquiries
      </div>

      <h1 className="page-title mt-4">Contact CareAudit USA</h1>
      <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
        Have a question about a facility report, need help unlocking your 30-day Pro PDF Pass, or
        want to inquire about advertising and partnerships? Reach out below.
      </p>

      <div className="mt-9 grid gap-8 lg:grid-cols-3">
        <div className="space-y-5">
          <div className="facility-card">
            <div className="flex items-center gap-2 text-primary">
              <Mail className="size-4" />
              <h2 className="text-sm font-bold text-foreground">Direct Email</h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              <a
                href="mailto:support@careauditusa.com"
                className="font-semibold text-primary underline"
              >
                support@careauditusa.com
              </a>
            </p>
          </div>

          <div className="facility-card">
            <div className="flex items-center gap-2 text-primary">
              <Clock className="size-4" />
              <h2 className="text-sm font-bold text-foreground">Response Time</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              We review inquiries Monday through Friday and typically respond within 24–48 business
              hours.
            </p>
          </div>

          <div className="facility-card">
            <div className="flex items-center gap-2 text-primary">
              <Info className="size-4" />
              <h2 className="text-sm font-bold text-foreground">Facility Record Corrections</h2>
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              CareAudit USA mirrors official federal CMS Care Compare and NPPES records. Facility
              administrators wishing to update star ratings, staffing hours, or CCN details must
              submit updates directly through CMS CASPER / iQIES or NPPES; changes sync here
              automatically on the next federal release.
            </p>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="rounded-lg border bg-card p-6">
            {submitted ? (
              <div className="space-y-3 py-6 text-center">
                <CheckCircle2 className="mx-auto size-10 text-emerald-600" />
                <h2 className="text-lg font-bold">Message Prepared</h2>
                <p className="mx-auto max-w-md text-sm text-muted-foreground">
                  Thank you, {name || "there"}. Click below to send your message directly through
                  your email client to <strong>support@careauditusa.com</strong>.
                </p>
                <div className="pt-2">
                  <Button asChild>
                    <a
                      href={`mailto:support@careauditusa.com?subject=${encodeURIComponent(
                        `[CareAudit USA - ${topic}]`,
                      )}&body=${encodeURIComponent(
                        `Name: ${name}\nReply Email: ${email}\nTopic: ${topic}\n\n${message}`,
                      )}`}
                    >
                      Open in Email App
                    </a>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Your Name</label>
                    <input
                      className="input w-full"
                      placeholder="Jane Doe"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold">Email Address *</label>
                    <input
                      type="email"
                      required
                      className="input w-full"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Inquiry Topic</label>
                  <select
                    className="input w-full"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  >
                    <option>General Question</option>
                    <option>Pro Legal Dossier PDF Support</option>
                    <option>Facility Data / CMS Record Inquiry</option>
                    <option>Advertising &amp; Media</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold">Message *</label>
                  <textarea
                    required
                    rows={5}
                    className="input h-auto w-full py-2.5"
                    placeholder="Include the facility name or CCN if asking about a specific report..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </div>

                <Button type="submit" size="lg">
                  Send Message
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}