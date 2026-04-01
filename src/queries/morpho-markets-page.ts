import {
  type UseQueryOptions,
  type UseQueryResult,
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query";
import { base, mainnet } from "wagmi/chains";
import {
  type MorphoMarketsPageResult,
  fetchMorphoMarketsPage,
} from "@/server/morphoMarketsPage";

export const morphoMarketsPageKeys = {
  root: ["morpho-markets-page"] as const,
  page: (args: { chainId: number; first: number; skip: number }) =>
    [...morphoMarketsPageKeys.root, args.chainId, args.first, args.skip] as const,
};

const STALE_MS = 60_000;

function isSupportedChain(chainId: number): boolean {
  return chainId === mainnet.id || chainId === base.id;
}

export type MorphoMarketsPageQueryArgs = {
  chainId: number;
  first: number;
  skip: number;
};

export function morphoMarketsPageQueryOptions(
  args: MorphoMarketsPageQueryArgs,
): UseQueryOptions<MorphoMarketsPageResult, Error> {
  const { chainId, first, skip } = args;

  return {
    queryKey: morphoMarketsPageKeys.page({ chainId, first, skip }),
    queryFn: () =>
      fetchMorphoMarketsPage({
        data: { chainId, first, skip },
      }),
    enabled: isSupportedChain(chainId),
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  };
}

export function useMorphoMarketsPage(
  args: MorphoMarketsPageQueryArgs,
): UseQueryResult<MorphoMarketsPageResult, Error> {
  return useQuery(morphoMarketsPageQueryOptions(args));
}
