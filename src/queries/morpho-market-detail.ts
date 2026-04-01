import {
  type UseQueryOptions,
  type UseQueryResult,
  useQuery,
} from "@tanstack/react-query";
import { base, mainnet } from "wagmi/chains";
import {
  type MorphoMarketDetail,
  fetchMorphoMarketByUniqueKey,
} from "@/server/morphoMarketDetail";

export const morphoMarketDetailKeys = {
  root: ["morpho-market-detail"] as const,
  detail: (args: { chainId: number; uniqueKey: string }) =>
    [...morphoMarketDetailKeys.root, args.chainId, args.uniqueKey] as const,
};

const STALE_MS = 60_000;

function isSupportedChain(chainId: number): boolean {
  return chainId === mainnet.id || chainId === base.id;
}

export type MorphoMarketDetailQueryArgs = {
  chainId: number;
  uniqueKey: string;
  enabled?: boolean;
};

export function morphoMarketDetailQueryOptions(
  args: MorphoMarketDetailQueryArgs,
): UseQueryOptions<{ market: MorphoMarketDetail | null }, Error> {
  const { chainId, uniqueKey, enabled = true } = args;
  const key = uniqueKey.trim();

  return {
    queryKey: morphoMarketDetailKeys.detail({ chainId, uniqueKey: key }),
    queryFn: () =>
      fetchMorphoMarketByUniqueKey({
        data: { chainId, uniqueKey: key },
      }),
    enabled: Boolean(key) && isSupportedChain(chainId) && enabled,
    staleTime: STALE_MS,
  };
}

export function useMorphoMarketDetail(
  args: MorphoMarketDetailQueryArgs,
): UseQueryResult<{ market: MorphoMarketDetail | null }, Error> {
  return useQuery(morphoMarketDetailQueryOptions(args));
}
