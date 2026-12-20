import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { searchSchema, directoryOptions, meta } from "@/lib/care-data";
import { zodValidator } from "@tanstack/zod-adapter";
import { Directory } from "@/components/care/directory";
import { PageError, Missing } from "@/components/care/shared";
export const Route = createFileRoute("/search")({
  validateSearch: zodValidator(searchSchema),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(directoryOptions(deps)),
  head: () =>
    meta(
      "Find a nursing home",
      "Search public nursing home ratings, federal fines, safety citations, and staffing. Compare verified facility records.",
    "/search",
  { noindex: true },
),
  component: SearchPage,
  errorComponent: PageError,
  notFoundComponent: Missing,
});
function SearchPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  return (
    <Directory
      value={search}
      onChange={(next) => {
        void navigate({ to: "/search", search: next });
      }}
      title="Find the care that’s right for you"
    />
  );
}
