import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, UserRound, Building2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { npiOptions, meta } from "@/lib/care-data";
import { ProviderCard, PageError, Missing } from "@/components/care/shared";
export const Route = createFileRoute("/npi-lookup")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { q?: string; type?: string } => ({
    ...(typeof s["q"] === "string" ? { q: s["q"] } : {}),
    ...(s["type"] === "organization" ? { type: "organization" } : {}),
  }),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", type: search.type ?? "individual" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(npiOptions(deps.q, deps.type)),
  head: () =>
    meta(
      "NPI provider lookup",
      "Search individual healthcare professionals and organizations in the live NIH NLM / NPPES National Provider Identifier registry.",
    ),
  component: NpiPage,
  errorComponent: PageError,
  notFoundComponent: Missing,
});
function NpiPage() {
  const search = Route.useSearch();
  const type = search.type ?? "individual";
  const q = search.q ?? "";
  const [draft, setDraft] = useState(q);
  const navigate = useNavigate();
  const { data } = useSuspenseQuery(npiOptions(q, type));
  return (
    <main className="wrap section min-h-[650px]">
      <div className="eyebrow">
        <ShieldCheck className="size-3.5" />
        Live public provider registry
      </div>
      <h1 className="page-title mt-3">Know who’s providing your care.</h1>
      <p className="section-subtitle">
        Look up a healthcare professional or organization in the national NPI registry.
      </p>
      <div className="mt-8 flex gap-3">
        {[
          { value: "individual", label: "Individuals", Icon: UserRound },
          { value: "organization", label: "Organizations", Icon: Building2 },
        ].map((t) => (
          <Button
            key={t.value}
            variant={type === t.value ? "default" : "outline"}
            onClick={() => {
              void navigate({ to: "/npi-lookup", search: { q, type: t.value } });
            }}
          >
            <t.Icon />
            {t.label}
          </Button>
        ))}
      </div>
      <form
        className="mt-5 flex gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void navigate({ to: "/npi-lookup", search: { q: draft, type } });
        }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <input
            className="input pl-10"
            aria-label="Search NPI registry"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="NPI number, name, specialty, city, or state"
            required
          />
        </div>
        <Button type="submit" className="h-[42px]">
          Search registry
        </Button>
      </form>
      {!q ? (
        <div className="my-20 text-center">
          <ShieldCheck className="mx-auto size-12 text-primary" />
          <h2 className="mt-5 text-xl">One registry. A clearer picture.</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Public provider records from NIH NLM and NPPES.
          </p>
        </div>
      ) : (
        <>
          <p className="my-6 text-sm text-muted-foreground">
            {data.total.toLocaleString()} matching records
            {data.total > 25 ? " · Showing the first 25" : ""}
          </p>
          {data.rows.length ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {data.rows.map((p) => (
                <ProviderCard key={p.npi} p={p} />
              ))}
            </div>
          ) : (
            <div className="connection-note">
              No providers found. Try a name, specialty, or another location.
            </div>
          )}
        </>
      )}
      <p className="mt-10 text-xs text-muted-foreground">
        An NPI identifies a registered provider. It does not confirm licensure, credentials, or
        quality of care.
      </p>
    </main>
  );
}
