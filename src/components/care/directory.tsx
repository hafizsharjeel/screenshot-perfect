import { useSuspenseQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Search, SlidersHorizontal, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { directoryOptions, states, type Filters } from "@/lib/care-data";
import { ConnectionNote, FacilityCard } from "./shared";

export function Directory({
  value,
  onChange,
  title,
}: {
  value: Filters;
  onChange: (f: Filters) => void;
  title: string;
}) {
  const { data } = useSuspenseQuery(directoryOptions(value));
  const [draft, setDraft] = useState(value.q);

  useEffect(() => {
    setDraft(value.q);
  }, [value.q]);

  function update(partial: Partial<Filters>) {
    onChange({ ...value, ...partial, page: partial.page ?? 0 });
  }

  return (
    <main className="wrap section">
      <div className="eyebrow">
        <Search className="size-3.5" />
        Facility directory
      </div>
      <h1 className="page-title mt-3">{title}</h1>
      <p className="section-subtitle">
        A clearer picture of care. Ratings, staffing, inspections, and federal fines.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: draft });
        }}
        className="mt-7 flex gap-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <input
            aria-label="Search facilities"
            className="input pl-10"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Facility name, city, state, or ZIP code (e.g. Brooklyn, NY or 90210)"
          />
        </div>
        <Button type="submit" className="h-[42px]">
          Search
        </Button>
      </form>
      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-6">
          <h2 className="flex items-center gap-2 text-sm">
            <SlidersHorizontal className="size-4 text-primary" />
            Refine your search
          </h2>
          <label className="block text-xs font-semibold">
            State
            <select
              className="input mt-2"
              value={value.state}
              onChange={(e) => update({ state: e.target.value })}
            >
              <option value="">All states</option>
              {states.map((s) => (
                <option value={s.code} key={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold">
            Minimum overall rating
            <select
              className="input mt-2"
              value={value.rating}
              onChange={(e) => update({ rating: Number(e.target.value) })}
            >
              <option value={0}>Any rating</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} star{n > 1 ? "s" : ""} & up
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-3 text-sm">
            <Checkbox checked={value.zero} onCheckedChange={(v) => update({ zero: v === true })} />
            Zero fines only
          </label>
          <label className="flex items-center gap-3 text-sm">
            <Checkbox checked={value.safe} onCheckedChange={(v) => update({ safe: v === true })} />
            No abuse citations
          </label>
          <label className="block text-xs font-semibold">
            Ownership type
            <select
              className="input mt-2"
              value={value.ownership}
              onChange={(e) => update({ ownership: e.target.value })}
            >
              <option value="">All ownership types</option>
              {[
                "For profit - Corporation",
                "For profit - Individual",
                "For profit - Partnership",
                "For profit - Limited Liability company",
                "Non profit - Corporation",
                "Non profit - Church related",
                "Non profit - Other",
                "Government - Federal",
                "Government - State",
                "Government - County",
                "Government - City",
                "Government - City/county",
                "Government - Hospital district",
              ].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDraft("");
              onChange({
                ...value,
                q: "",
                state: "",
                rating: 0,
                zero: false,
                safe: false,
                ownership: "",
                sort: "featured",
                page: 0,
              });
            }}
          >
            Clear filters
          </Button>
        </aside>
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">
              {data ? `${data.count.toLocaleString()} facilities found` : "Public facility records"}
            </span>
            <select
              aria-label="Sort facilities"
              className="input w-auto"
              value={value.sort}
              onChange={(e) => update({ sort: e.target.value })}
            >
              <option value="featured">All facilities (A–Z)</option>
              <option value="rating">Highest rated</option>
              <option value="low">Lowest fines</option>
              <option value="high">Highest fines</option>
              <option value="beds">Most beds</option>
            </select>
          </div>

          {data?.fallbackNote && (
            <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-primary/25 bg-accent px-4 py-3 text-xs font-semibold text-primary">
              <MapPin className="size-4 shrink-0" />
              <span>{data.fallbackNote}</span>
            </div>
          )}

          {!data ? (
            <ConnectionNote />
          ) : data.rows.length === 0 ? (
            <div className="connection-note">
              <div>
                <h3>No facilities match these filters</h3>
                <p className="section-subtitle">Try another location or broaden your filters.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {data.rows.map((f) => (
                  <FacilityCard f={f} key={f.ccn} />
                ))}
              </div>
              <div className="mt-7 flex items-center justify-between">
                <Button
                  variant="outline"
                  disabled={value.page === 0}
                  onClick={() => update({ page: value.page - 1 })}
                >
                  <ChevronLeft />
                  Previous
                </Button>
                <span className="text-xs text-muted-foreground">
                  Page {value.page + 1} of {Math.ceil(data.count / 24)}
                </span>
                <Button
                  variant="outline"
                  disabled={(value.page + 1) * 24 >= data.count}
                  onClick={() => update({ page: value.page + 1 })}
                >
                  Next
                  <ChevronRight />
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}