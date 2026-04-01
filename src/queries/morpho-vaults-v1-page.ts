import {
  type UseQueryOptions,
  type UseQueryResult,
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query";
import { base, mainnet } from "wagmi/chains";
import {
  type MorphoVaultsV1PageResult,
  fetchMorphoVaultsV1Page,
} from "@/server/morphoVaultsV1Page";

export const morphoVaultsV1PageKeys = {
  root: ["morpho-vaults-v1-page"] as const,
  page: (args: { chainId: number; first: number; skip: number }) =>
    [...morphoVaultsV1PageKeys.root, args.chainId, args.first, args.skip] as const,
};

const STALE_MS = 60_000;

function isSupportedChain(chainId: number): boolean {
  return chainId === mainnet.id || chainId === base.id;
}

export type MorphoVaultsV1PageQueryArgs = {
  chainId: number;
  first: number;
  skip: number;
};

export function morphoVaultsV1PageQueryOptions(
  args: MorphoVaultsV1PageQueryArgs,
): UseQueryOptions<MorphoVaultsV1PageResult, Error> {
  const { chainId, first, skip } = args;

  return {
    queryKey: morphoVaultsV1PageKeys.page({ chainId, first, skip }),
    queryFn: () =>
      fetchMorphoVaultsV1Page({
        data: { chainId, first, skip },
      }),
    enabled: isSupportedChain(chainId),
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  };
}

export function useMorphoVaultsV1Page(
  args: MorphoVaultsV1PageQueryArgs,
): UseQueryResult<MorphoVaultsV1PageResult, Error> {
  return useQuery(morphoVaultsV1PageQueryOptions(args));
}
