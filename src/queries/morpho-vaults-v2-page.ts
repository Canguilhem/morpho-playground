import {
  type UseQueryOptions,
  type UseQueryResult,
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query";
import { base, mainnet } from "wagmi/chains";
import {
  type MorphoVaultsV2PageResult,
  fetchMorphoVaultsV2Page,
} from "@/server/morphoVaultsV2Page";

export const morphoVaultsV2PageKeys = {
  root: ["morpho-vaults-v2-page"] as const,
  page: (args: { chainId: number; first: number; skip: number }) =>
    [...morphoVaultsV2PageKeys.root, args.chainId, args.first, args.skip] as const,
};

const STALE_MS = 60_000;

function isSupportedChain(chainId: number): boolean {
  return chainId === mainnet.id || chainId === base.id;
}

export type MorphoVaultsV2PageQueryArgs = {
  chainId: number;
  first: number;
  skip: number;
};

export function morphoVaultsV2PageQueryOptions(
  args: MorphoVaultsV2PageQueryArgs,
): UseQueryOptions<MorphoVaultsV2PageResult, Error> {
  const { chainId, first, skip } = args;

  return {
    queryKey: morphoVaultsV2PageKeys.page({ chainId, first, skip }),
    queryFn: () =>
      fetchMorphoVaultsV2Page({
        data: { chainId, first, skip },
      }),
    enabled: isSupportedChain(chainId),
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  };
}

export function useMorphoVaultsV2Page(
  args: MorphoVaultsV2PageQueryArgs,
): UseQueryResult<MorphoVaultsV2PageResult, Error> {
  return useQuery(morphoVaultsV2PageQueryOptions(args));
}
