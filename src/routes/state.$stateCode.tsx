import { createFileRoute, useNavigate, notFound } from "@tanstack/react-router";
import { searchSchema, directoryOptions, meta, states } from "@/lib/care-data";
import { zodValidator } from "@tanstack/zod-adapter";
import { Directory } from "@/components/care/directory";
import { PageError, Missing } from "@/components/care/shared";
export const Route = createFileRoute("/state/$stateCode")({
  validateSearch: zodValidator(searchSchema),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps, params }) => {
    const state = params.stateCode.toUpperCase();
    if (!states.some((s) => s.code === state)) throw notFound();
    return context.queryClient.ensureQueryData(directoryOptions({ ...deps, state }));
  },
  head: ({ params }) => {
    const code = params.stateCode.toLowerCase();
    const stateName =
      states.find((s) => s.code === params.stateCode.toUpperCase())?.name ??
      params.stateCode.toUpperCase();

    return meta(
      `Nursing homes in ${stateName}`,
      `Explore nursing home ratings, staffing measures, safety citations, and federal fines in ${stateName}.`,
      `/state/${code}`,
    );
  },
  component: StatePage,
  errorComponent: PageError,
  notFoundComponent: Missing,
});

function StatePage() {
  const search = Route.useSearch();
  const { stateCode } = Route.useParams();
  const navigate = useNavigate();
  const state = stateCode.toUpperCase();

  return (
    <Directory
      value={{ ...search, state }}
      onChange={(next) => {
        if (next.state !== state) {
          void navigate({ to: "/search", search: next });
        } else {
          void navigate({
            to: "/state/$stateCode",
            params: { stateCode: stateCode.toLowerCase() },
            search: next,
          });
        }}}
      title={`Nursing homes in ${states.find((s) => s.code === state)?.name ?? state}`}
    />
  );
}