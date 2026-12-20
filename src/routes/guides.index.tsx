import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, ArrowUpRight, Clock } from "lucide-react";
import { meta } from "@/lib/care-data";
import { GUIDES } from "@/lib/guides-data";

export const Route = createFileRoute("/guides/")({
  head: () =>
    meta(
      "Care Guides & Family Resources",
      "Plain-language guides on reading CMS 5-star nursing home ratings, checking PECOS & NPI records, and touring senior care facilities.",
    "/guides",
  ),
  component: GuidesPage,
});

function GuidesPage() {
  return (
    <main className="wrap section min-h-[600px]">
      <div className="eyebrow">
        <BookOpen className="size-3.5" />
        CareAudit Guides
      </div>

      <h1 className="page-title mt-4 max-w-3xl">
        Practical guides for safer senior care decisions
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
        Simple, plain-language articles to help families understand federal nursing home ratings,
        inspection records, staffing numbers, and Medicare provider verification.
      </p>

      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {GUIDES.map((g) => (
          <Link
            key={g.slug}
            to="/guides/$slug"
            params={{ slug: g.slug }}
            className="facility-card group flex flex-col justify-between transition-all duration-200 hover:border-primary/40 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="pill">{g.category}</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="size-3" />
                  {g.readTime}
                </span>
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-foreground transition-colors group-hover:text-primary">
                {g.title}
              </h2>
              <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{g.summary}</p>
            </div>

            <div className="mt-5 flex items-center gap-1.5 border-t pt-4 text-sm font-bold text-primary">
              Read guide
              <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}