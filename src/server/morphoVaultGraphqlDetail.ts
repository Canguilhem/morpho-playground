import { createServerFn } from "@tanstack/react-start";
import { isAddress } from "viem";
import { base, mainnet } from "viem/chains";
import { morphoGraphqlRequestAllowNotFound } from "@/server/morphoGraphql";

export type MorphoVaultGraphqlDetailInput = {
  chainId: number;
  address: string;
};

export type MorphoVaultV1GqlDetail = {
  kind: "v1";
  address: string;
  name: string;
  symbol: string;
  listed: boolean;
  asset: { symbol: string; decimals: number; address: string };
  totalAssets: string;
  totalAssetsUsd: number | null;
  totalSupply: string;
  netApy: number | null;
  performanceFeeWad: string | null;
  curator: string | null;
  feeRecipient: string | null;
};

export type MorphoVaultV2GqlDetail = {
  kind: "v2";
  address: string;
  name: string;
  symbol: string;
  listed: boolean;
  asset: { symbol: string; decimals: number; address: string };
  totalAssets: string;
  totalAssetsUsd: number | null;
  totalSupply: string;
  netApy: number | null;
  performanceFeeWad: string;
  managementFeeWad: string;
  performanceFeeRecipient: string | null;
  managementFeeRecipient: string | null;
};

export type MorphoVaultGraphqlDetailResult = {
  vault: MorphoVaultV1GqlDetail | MorphoVaultV2GqlDetail | null;
};

const V1_QUERY = `
query MorphoVaultV1Detail($address: String!, $chainId: Int!) {
  vaultByAddress(address: $address, chainId: $chainId) {
    address
    name
    symbol
    listed
    asset {
      symbol
      decimals
      address
    }
    state {
      totalAssets
      totalAssetsUsd
      totalSupply
      netApy
      fee
      curator
      feeRecipient
    }
  }
}
`;

const V2_QUERY = `
query MorphoVaultV2Detail($address: String!, $chainId: Int!) {
  vaultV2ByAddress(address: $address, chainId: $chainId) {
    address
    name
    symbol
    listed
    totalAssets
    totalAssetsUsd
    totalSupply
    netApy
    performanceFee
    managementFee
    performanceFeeRecipient
    managementFeeRecipient
    asset {
      symbol
      decimals
      address
    }
  }
}
`;

type GqlV1 = {
  vaultByAddress: {
    address: string;
    name: string;
    symbol: string;
    listed: boolean;
    asset: { symbol: string; decimals: number; address: string } | null;
    state: {
      totalAssets: string | number;
      totalAssetsUsd: number | null;
      totalSupply: string;
      netApy: number | null;
      fee: string | number | null;
      curator: string | null;
      feeRecipient: string | null;
    } | null;
  } | null;
};

type GqlV2 = {
  vaultV2ByAddress: {
    address: string;
    name: string;
    symbol: string;
    listed: boolean;
    totalAssets: string | number;
    totalAssetsUsd: number | null;
    totalSupply: string;
    netApy: number | null;
    performanceFee: string | number;
    managementFee: string | number;
    performanceFeeRecipient: string | null;
    managementFeeRecipient: string | null;
    asset: { symbol: string; decimals: number; address: string } | null;
  } | null;
};

function str(n: string | number | bigint): string {
  return typeof n === "string" ? n : String(n);
}

const FALLBACK_ASSET = { symbol: "—", decimals: 18, address: "" };

export const fetchMorphoVaultGraphqlDetail = createServerFn({ method: "POST" })
  .inputValidator((input: MorphoVaultGraphqlDetailInput) => {
    if (input.chainId !== mainnet.id && input.chainId !== base.id) {
      throw new Error("chainId must be Ethereum (1) or Base (8453)");
    }
    const addr = input.address.trim();
    if (!isAddress(addr)) {
      throw new Error("Invalid vault address");
    }
    return { chainId: input.chainId, address: addr.toLowerCase() };
  })
  .handler(async ({ data }): Promise<MorphoVaultGraphqlDetailResult> => {
    const [v1, v2] = await Promise.all([
      morphoGraphqlRequestAllowNotFound<GqlV1>(V1_QUERY, {
        address: data.address,
        chainId: data.chainId,
      }),
      morphoGraphqlRequestAllowNotFound<GqlV2>(V2_QUERY, {
        address: data.address,
        chainId: data.chainId,
      }),
    ]);

    const v1row = v1?.vaultByAddress ?? null;
    if (v1row?.state) {
      const fee = v1row.state.fee;
      return {
        vault: {
          kind: "v1",
          address: v1row.address.toLowerCase(),
          name: v1row.name,
          symbol: v1row.symbol,
          listed: v1row.listed,
          asset: v1row.asset ?? FALLBACK_ASSET,
          totalAssets: str(v1row.state.totalAssets),
          totalAssetsUsd: v1row.state.totalAssetsUsd ?? null,
          totalSupply: v1row.state.totalSupply,
          netApy: v1row.state.netApy ?? null,
          performanceFeeWad:
            fee === null || fee === undefined ? null : str(fee),
          curator: v1row.state.curator,
          feeRecipient: v1row.state.feeRecipient,
        },
      };
    }

    const v2row = v2?.vaultV2ByAddress ?? null;
    if (v2row) {
      return {
        vault: {
          kind: "v2",
          address: v2row.address.toLowerCase(),
          name: v2row.name,
          symbol: v2row.symbol,
          listed: v2row.listed,
          asset: v2row.asset ?? FALLBACK_ASSET,
          totalAssets: str(v2row.totalAssets),
          totalAssetsUsd: v2row.totalAssetsUsd ?? null,
          totalSupply: v2row.totalSupply,
          netApy: v2row.netApy ?? null,
          performanceFeeWad: str(v2row.performanceFee),
          managementFeeWad: str(v2row.managementFee),
          performanceFeeRecipient: v2row.performanceFeeRecipient,
          managementFeeRecipient: v2row.managementFeeRecipient,
        },
      };
    }

    return { vault: null };
  });
