import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Clock, Search } from "lucide-react";
import { meta } from "@/lib/care-data";
import { GUIDES } from "@/lib/guides-data";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/guides/$slug")({
  loader: ({ params }) => {
    const article = GUIDES.find((g) => g.slug === params.slug);
    return { article: article ?? null };
  },
  head: ({ loaderData, params }) =>
    meta(
      loaderData?.article?.title ?? "Care Guide",
      loaderData?.article?.summary ?? "Practical senior care guide from CareAudit USA.",
      `/guides/${params.slug}`,
      !loaderData?.article ? { noindex: true } : undefined,
    ),
  component: GuideArticlePage,
});

function GuideArticlePage() {
  const { article } = Route.useLoaderData();

  if (!article) {
    return (
      <main className="wrap section min-h-[500px]">
        <h1 className="page-title">Guide not found</h1>
        <p className="mt-3 text-muted-foreground">
          The article you are looking for does not exist or may have moved.
        </p>
        <Button asChild className="mt-5">
          <Link to="/guides">Back to all guides</Link>
        </Button>
      </main>
    );
  }

  return (
    <main className="wrap section min-h-[600px]">
      <Link
        to="/guides"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="size-4" />
        All Guides
      </Link>

      <article className="mt-6 max-w-3xl">
        <div className="flex flex-wrap items-center gap-3">
          <span className="pill">
            <BookOpen className="size-3" />
            {article.category}
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="size-3" />
            {article.readTime}
          </span>
          <span className="text-xs text-muted-foreground">Updated {article.updatedAt}</span>
        </div>

        <h1 className="page-title mt-4">{article.title}</h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">{article.summary}</p>

        <div className="mt-9 space-y-8 border-t pt-8">
          {article.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="section-title">{sec.heading}</h2>
              <div className="mt-3 space-y-3 text-sm leading-7 text-muted-foreground">
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              {sec.bullets && (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-muted-foreground">
                  {sec.bullets.map((b, idx) => (
                    <li key={idx}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <div className="mt-10 rounded-xl border bg-accent/40 p-6">
          <h2 className="text-base font-bold text-foreground">
            Ready to check a nursing home or provider?
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Search over 14,600 Medicare-certified facilities or verify any doctor&apos;s NPI and
            PECOS status for free.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/search">
                <Search className="size-4" />
                Find a facility
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/npi-lookup">NPI / PECOS lookup</Link>
            </Button>
          </div>
        </div>
      </article>
    </main>
  );
}