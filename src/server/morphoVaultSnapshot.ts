import { createServerFn } from "@tanstack/react-start";
import { UnknownOfFactory } from "@morpho-org/blue-sdk";
import {
  fetchAccrualVault,
  fetchToken,
  fetchVaultUser,
  fetchVaultV2,
} from "@morpho-org/blue-sdk-viem";
import {
  type Address,
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  erc20Abi,
  erc4626Abi,
  http,
  isAddress,
  zeroAddress,
} from "viem";
import { base, mainnet } from "viem/chains";

export type MorphoVaultSnapshotInput = {
  chainId: number;
  vault: string;
  version: "v1" | "v2";
  user?: string;
};

export type MorphoVaultSnapshot = {
  meta: {
    requestedVersion: "v1" | "v2";
    resolvedVersion: "v1" | "v2";
  };
  vault: {
    name?: string;
    symbol?: string;
    asset: Address;
    totalAssets: string;
    totalSupply: string;
    decimals: number;
    assetDecimals: number;
    /** V1 MetaMorpho curator; null for Vault V2 */
    curator: Address | null;
    /** V1 performance fee on interest (WAD, 1e18 = 100%) */
    feeWad: string | null;
    feeRecipient: Address | null;
    /** V2 performance fee (WAD) */
    performanceFeeWad: string | null;
    /** V2 management fee (WAD) */
    managementFeeWad: string | null;
    performanceFeeRecipient: Address | null;
    managementFeeRecipient: Address | null;
  };
  /** Per-market / adapter caps from Morpho SDK (V1 = withdraw-queue markets; V2 = liquidity adapter ids). */
  allocations:
    | {
        kind: "v1";
        supplyQueue: string[];
        withdrawQueue: string[];
        markets: Array<{
          marketId: string;
          /** e.g. `cbBTC / USDC` or loan symbol for idle markets */
          label: string;
          isIdle: boolean;
          /** WAD-scaled LLTV as percent (e.g. 86); null when idle */
          lltvPercent: number | null;
          loanToken: string;
          collateralToken: string;
          loanSymbol: string;
          collateralSymbol: string;
          supplyAssets: string;
          supplyShares: string;
          cap: string;
          pendingCap: { value: string; validAt: string };
          removableAt: string;
          enabled: boolean;
        }>;
      }
    | {
        kind: "v2";
        liquidityAllocations: Array<{
          id: string;
          absoluteCap: string;
          relativeCap: string;
          allocation: string;
        }>;
      };
  vaultUser: { allowance: string; isAllocator: boolean } | null;
  userPosition: {
    assetBalance: string;
    shareBalance: string;
    allowance: string;
  } | null;
};

/** V1 multicall / V2 factory checks throw this; V2 deployless reverts use the same selector name. */
function isMorphoVaultFactoryMismatchError(error: unknown): boolean {
  if (error instanceof UnknownOfFactory) return true;
  if (!(error instanceof BaseError)) return false;
  const revert = error.walk((e) => e instanceof ContractFunctionRevertedError);
  return (
    revert instanceof ContractFunctionRevertedError &&
    revert.data?.errorName === "UnknownOfFactory"
  );
}

type MorphoPublicClient = Parameters<typeof fetchAccrualVault>[1];

const WAD = 10n ** 18n;

function lltvToPercent(lltv: bigint): number {
  return Math.round(Number((lltv * 10000n) / WAD)) / 100;
}

function shortAddrRef(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

type TokenFetchClient = Parameters<typeof fetchToken>[1];

async function tokenSymbolMap(
  client: TokenFetchClient,
  chainId: number,
  addresses: readonly Address[],
): Promise<Map<string, string>> {
  const lowerUnique = [...new Set(addresses.map((a) => a.toLowerCase()))];
  const entries = await Promise.all(
    lowerUnique.map(async (lower) => {
      const addr = lower as Address;
      try {
        const t = await fetchToken(addr, client, { chainId });
        const sym = t.symbol?.trim();
        return [lower, sym && sym.length > 0 ? sym : shortAddrRef(addr)] as const;
      } catch {
        return [lower, shortAddrRef(addr)] as const;
      }
    }),
  );
  return new Map(entries);
}

function symOf(
  map: Map<string, string>,
  token: Address,
  fallbackAddr: Address,
): string {
  return map.get(token.toLowerCase()) ?? shortAddrRef(fallbackAddr);
}

async function fetchMorphoVaultEntity(
  vaultAddr: Address,
  chainId: number,
  preferred: "v1" | "v2",
  client: MorphoPublicClient,
): Promise<{
  entity:
    | Awaited<ReturnType<typeof fetchAccrualVault>>
    | Awaited<ReturnType<typeof fetchVaultV2>>;
  resolvedVersion: "v1" | "v2";
}> {
  const load = (v: "v1" | "v2") =>
    v === "v1"
      ? fetchAccrualVault(vaultAddr, client, { chainId })
      : fetchVaultV2(vaultAddr, client, { chainId });

  try {
    const entity = await load(preferred);
    return { entity, resolvedVersion: preferred };
  } catch (first) {
    if (!isMorphoVaultFactoryMismatchError(first)) throw first;
    const alt: "v1" | "v2" = preferred === "v1" ? "v2" : "v1";
    const entity = await load(alt);
    return { entity, resolvedVersion: alt };
  }
}

function serverRpcUrl(chainId: number): string {
  const key = process.env.ALCHEMY_API_KEY;
  const main = process.env.SERVER_MAINNET_RPC_URL;
  const bas = process.env.SERVER_BASE_RPC_URL;

  if (chainId === mainnet.id) {
    return (
      main ??
      (key
        ? `https://eth-mainnet.g.alchemy.com/v2/${key}`
        : "https://ethereum.publicnode.com")
    );
  }
  if (chainId === base.id) {
    return (
      bas ??
      (key
        ? `https://base-mainnet.g.alchemy.com/v2/${key}`
        : "https://base-rpc.publicnode.com")
    );
  }
  throw new Error(`Unsupported chainId: ${chainId}`);
}

export const fetchMorphoVaultSnapshot = createServerFn({ method: "POST" })
  .inputValidator((input: MorphoVaultSnapshotInput) => {
    if (input.chainId !== mainnet.id && input.chainId !== base.id) {
      throw new Error("chainId must be Ethereum (1) or Base (8453)");
    }
    if (!isAddress(input.vault)) {
      throw new Error("Invalid vault address");
    }
    if (input.user !== undefined && !isAddress(input.user)) {
      throw new Error("Invalid user address");
    }
    return input;
  })
  .handler(async ({ data }): Promise<MorphoVaultSnapshot> => {
    const chain = data.chainId === mainnet.id ? mainnet : base;
    const client = createPublicClient({
      chain,
      transport: http(serverRpcUrl(data.chainId), { batch: true }),
    });

    const vaultAddr = data.vault as Address;

    const { entity, resolvedVersion } = await fetchMorphoVaultEntity(
      vaultAddr,
      data.chainId,
      data.version,
      client as MorphoPublicClient,
    );

    const assetDecimals = await client.readContract({
      address: entity.asset,
      abi: erc20Abi,
      functionName: "decimals",
    });

    const v1Gov =
      resolvedVersion === "v1"
        ? (entity as Awaited<ReturnType<typeof fetchAccrualVault>>)
        : null;
    const v2Gov =
      resolvedVersion === "v2"
        ? (entity as Awaited<ReturnType<typeof fetchVaultV2>>)
        : null;

    const vault = {
      name: entity.name,
      symbol: entity.symbol,
      asset: entity.asset,
      totalAssets: entity.totalAssets.toString(),
      totalSupply: entity.totalSupply.toString(),
      decimals: entity.decimals,
      assetDecimals,
      curator: v1Gov?.curator ?? null,
      feeWad: v1Gov ? v1Gov.fee.toString() : null,
      feeRecipient: v1Gov?.feeRecipient ?? null,
      performanceFeeWad: v2Gov ? v2Gov.performanceFee.toString() : null,
      managementFeeWad: v2Gov ? v2Gov.managementFee.toString() : null,
      performanceFeeRecipient: v2Gov?.performanceFeeRecipient ?? null,
      managementFeeRecipient: v2Gov?.managementFeeRecipient ?? null,
    };

    let allocations: MorphoVaultSnapshot["allocations"];
    if (resolvedVersion === "v1") {
      const v1 = entity as Awaited<ReturnType<typeof fetchAccrualVault>>;
      const allocationRows = [...v1.allocations.values()];
      const tokenAddrs: Address[] = [];
      for (const a of allocationRows) {
        const { loanToken, collateralToken } = a.position.market.params;
        tokenAddrs.push(loanToken);
        if (collateralToken !== zeroAddress) tokenAddrs.push(collateralToken);
      }
      const symbols = await tokenSymbolMap(
        client as TokenFetchClient,
        data.chainId,
        tokenAddrs,
      );

      allocations = {
        kind: "v1",
        supplyQueue: v1.supplyQueue.map((id) => String(id)),
        withdrawQueue: v1.withdrawQueue.map((id) => String(id)),
        markets: allocationRows.map((a) => {
          const mkt = a.position.market;
          const { loanToken, collateralToken, lltv } = mkt.params;
          const loanSymbol = symOf(symbols, loanToken, loanToken);
          const isIdle = mkt.isIdle;
          const collateralSymbol = isIdle
            ? ""
            : symOf(symbols, collateralToken, collateralToken);
          const label = isIdle ? loanSymbol : `${collateralSymbol} / ${loanSymbol}`;
          return {
            marketId: String(a.marketId),
            label,
            isIdle,
            lltvPercent: isIdle ? null : lltvToPercent(lltv),
            loanToken,
            collateralToken,
            loanSymbol,
            collateralSymbol,
            supplyAssets: a.position.supplyAssets.toString(),
            supplyShares: a.position.supplyShares.toString(),
            cap: a.config.cap.toString(),
            pendingCap: {
              value: a.config.pendingCap.value.toString(),
              validAt: a.config.pendingCap.validAt.toString(),
            },
            removableAt: a.config.removableAt.toString(),
            enabled: a.config.enabled,
          };
        }),
      };
    } else {
      const v2 = entity as Awaited<ReturnType<typeof fetchVaultV2>>;
      allocations = {
        kind: "v2",
        liquidityAllocations: (v2.liquidityAllocations ?? []).map((row) => ({
          id: String(row.id),
          absoluteCap: row.absoluteCap.toString(),
          relativeCap: row.relativeCap.toString(),
          allocation: row.allocation.toString(),
        })),
      };
    }

    let vaultUser: MorphoVaultSnapshot["vaultUser"] = null;
    let userPosition: MorphoVaultSnapshot["userPosition"] = null;

    if (data.user) {
      const user = data.user as Address;

      if (resolvedVersion === "v1") {
        const vu = await fetchVaultUser(vaultAddr, user, client, {
          chainId: data.chainId,
        });
        vaultUser = {
          allowance: vu.allowance.toString(),
          isAllocator: vu.isAllocator,
        };
      }

      const [assetBalance, shareBalance, allowance] = await Promise.all([
        client.readContract({
          address: entity.asset,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [user],
        }),
        client.readContract({
          address: vaultAddr,
          abi: erc4626Abi,
          functionName: "balanceOf",
          args: [user],
        }),
        client.readContract({
          address: entity.asset,
          abi: erc20Abi,
          functionName: "allowance",
          args: [user, vaultAddr],
        }),
      ]);

      userPosition = {
        assetBalance: assetBalance.toString(),
        shareBalance: shareBalance.toString(),
        allowance: allowance.toString(),
      };
    }

    const result: MorphoVaultSnapshot = {
      meta: {
        requestedVersion: data.version,
        resolvedVersion,
      },
      vault,
      allocations,
      vaultUser,
      userPosition,
    };

    if (process.env.DEBUG_MORPHO_SNAPSHOT === "1") {
      console.log(
        "[fetchMorphoVaultSnapshot]",
        JSON.stringify(result, null, 2),
      );
    }

    return result;
  });
