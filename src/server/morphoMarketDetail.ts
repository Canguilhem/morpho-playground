import { createServerFn } from "@tanstack/react-start";
import { base, mainnet } from "viem/chains";
import { morphoGraphqlRequestAllowNotFound } from "@/server/morphoGraphql";

const WAD = 10n ** 18n;

export type MorphoMarketDetailInput = {
  chainId: number;
  uniqueKey: string;
};

export type MorphoMarketDetail = {
  uniqueKey: string;
  lltvWad: string;
  lltvPercent: number;
  listed: boolean;
  loanAsset: { symbol: string; decimals: number; address: string };
  collateralAsset: { symbol: string; address: string };
  supplyAssetsUsd: number | null;
  borrowAssetsUsd: number | null;
  utilization: number | null;
};

const MARKET_BY_KEY_QUERY = `
query MorphoMarketByKey($chainId: Int!, $uniqueKey: String!) {
  marketByUniqueKey(uniqueKey: $uniqueKey, chainId: $chainId) {
    uniqueKey
    lltv
    listed
    loanAsset {
      symbol
      decimals
      address
    }
    collateralAsset {
      symbol
      address
    }
    state {
      supplyAssetsUsd
      borrowAssetsUsd
      utilization
    }
  }
}
`;

type GqlAsset = { symbol: string; decimals: number; address: string };
type GqlCollateral = { symbol: string; address: string };

type GqlRow = {
  uniqueKey: string;
  lltv: string;
  listed: boolean;
  loanAsset: GqlAsset | null;
  collateralAsset: GqlCollateral | null;
  state: {
    supplyAssetsUsd: number | null;
    borrowAssetsUsd: number | null;
    utilization: number | null;
  } | null;
};

type GqlResponse = {
  marketByUniqueKey: GqlRow | null;
};

const FALLBACK_LOAN: GqlAsset = {
  symbol: "—",
  decimals: 18,
  address: "",
};

const FALLBACK_COLLATERAL: GqlCollateral = {
  symbol: "—",
  address: "",
};

function normalizeUniqueKey(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (!t) return t;
  return t.startsWith("0x") ? t : `0x${t}`;
}

function lltvWadToPercent(lltvWad: string): number {
  const w = BigInt(lltvWad);
  return Math.round(Number((w * 10000n) / WAD)) / 100;
}

function mapRow(row: GqlRow): MorphoMarketDetail {
  return {
    uniqueKey: row.uniqueKey,
    lltvWad: row.lltv,
    lltvPercent: lltvWadToPercent(row.lltv),
    listed: row.listed,
    loanAsset: row.loanAsset ?? FALLBACK_LOAN,
    collateralAsset: row.collateralAsset ?? FALLBACK_COLLATERAL,
    supplyAssetsUsd: row.state?.supplyAssetsUsd ?? null,
    borrowAssetsUsd: row.state?.borrowAssetsUsd ?? null,
    utilization: row.state?.utilization ?? null,
  };
}

export const fetchMorphoMarketByUniqueKey = createServerFn({ method: "POST" })
  .inputValidator((input: MorphoMarketDetailInput) => {
    if (input.chainId !== mainnet.id && input.chainId !== base.id) {
      throw new Error("chainId must be Ethereum (1) or Base (8453)");
    }
    const key = normalizeUniqueKey(input.uniqueKey);
    if (!key || key.length < 4) {
      throw new Error("Invalid market unique key");
    }
    return { chainId: input.chainId, uniqueKey: key };
  })
  .handler(async ({ data }): Promise<{ market: MorphoMarketDetail | null }> => {
    const gql = await morphoGraphqlRequestAllowNotFound<GqlResponse>(
      MARKET_BY_KEY_QUERY,
      {
        chainId: data.chainId,
        uniqueKey: data.uniqueKey,
      },
    );

    const row = gql?.marketByUniqueKey ?? null;
    if (!row) {
      return { market: null };
    }
    return { market: mapRow(row) };
  });
