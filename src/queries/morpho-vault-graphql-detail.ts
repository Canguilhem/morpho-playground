import {
  type UseQueryOptions,
  type UseQueryResult,
  useQuery,
} from "@tanstack/react-query";
import { isAddress } from "viem";
import { base, mainnet } from "wagmi/chains";
import {
  type MorphoVaultGraphqlDetailResult,
  fetchMorphoVaultGraphqlDetail,
} from "@/server/morphoVaultGraphqlDetail";

export const morphoVaultGraphqlDetailKeys = {
  root: ["morpho-vault-graphql-detail"] as const,
  detail: (args: { chainId: number; address: string }) =>
    [
      ...morphoVaultGraphqlDetailKeys.root,
      args.chainId,
      args.address.toLowerCase(),
    ] as const,
};

const STALE_MS = 60_000;

function isSupportedChain(chainId: number): boolean {
  return chainId === mainnet.id || chainId === base.id;
}

export type MorphoVaultGraphqlDetailQueryArgs = {
  chainId: number;
  address: string;
  enabled?: boolean;
};

export function morphoVaultGraphqlDetailQueryOptions(
  args: MorphoVaultGraphqlDetailQueryArgs,
): UseQueryOptions<MorphoVaultGraphqlDetailResult, Error> {
  const { chainId, address, enabled = true } = args;
  const okAddr = address.trim();

  return {
    queryKey: morphoVaultGraphqlDetailKeys.detail({
      chainId,
      address: okAddr,
    }),
    queryFn: () =>
      fetchMorphoVaultGraphqlDetail({
        data: { chainId, address: okAddr },
      }),
    enabled:
      Boolean(okAddr && isAddress(okAddr)) && isSupportedChain(chainId) && enabled,
    staleTime: STALE_MS,
  };
}

export function useMorphoVaultGraphqlDetail(
  args: MorphoVaultGraphqlDetailQueryArgs,
): UseQueryResult<MorphoVaultGraphqlDetailResult, Error> {
  return useQuery(morphoVaultGraphqlDetailQueryOptions(args));
}
