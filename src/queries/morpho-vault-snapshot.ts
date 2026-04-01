import {
  type UseQueryOptions,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query'
import type { Address } from 'viem'
import { base, mainnet } from 'wagmi/chains'
import {
  type MorphoVaultSnapshot,
  fetchMorphoVaultSnapshot,
} from '@/server/morphoVaultSnapshot'

export const morphoVaultSnapshotKeys = {
  root: ['morpho-vault-snapshot'] as const,
  snapshot: (args: {
    chainId: number
    vault: Address | undefined
    version: 'v1' | 'v2'
    user: Address | undefined
  }) =>
    [
      ...morphoVaultSnapshotKeys.root,
      args.chainId,
      args.vault ?? null,
      args.version,
      args.user ?? null,
    ] as const,
}

const STALE_MS = 30_000

function isSupportedChain(chainId: number): boolean {
  return chainId === mainnet.id || chainId === base.id
}

export type MorphoVaultSnapshotQueryArgs = {
  chainId: number
  vaultAddress: Address | undefined
  version: 'v1' | 'v2'
  userAddress: Address | undefined
}

export function morphoVaultSnapshotQueryOptions(
  args: MorphoVaultSnapshotQueryArgs,
): UseQueryOptions<MorphoVaultSnapshot, Error> {
  const { chainId, vaultAddress, version, userAddress } = args

  return {
    queryKey: morphoVaultSnapshotKeys.snapshot({
      chainId,
      vault: vaultAddress,
      version,
      user: userAddress,
    }),
    queryFn: () =>
      fetchMorphoVaultSnapshot({
        data: {
          chainId,
          vault: vaultAddress!,
          version,
          ...(userAddress ? { user: userAddress } : {}),
        },
      }),
    enabled: Boolean(vaultAddress && isSupportedChain(chainId)),
    staleTime: STALE_MS,
  }
}

export function useMorphoVaultSnapshot(
  args: MorphoVaultSnapshotQueryArgs,
): UseQueryResult<MorphoVaultSnapshot, Error> {
  return useQuery(morphoVaultSnapshotQueryOptions(args))
}
