import { createServerFn } from "@tanstack/react-start";
import { base, mainnet } from "viem/chains";
import { morphoGraphqlRequest } from "@/server/morphoGraphql";

const WAD = 10n ** 18n;
const MAX_PAGE = 250;

export type MorphoMarketsPageInput = {
  chainId: number;
  first: number;
  skip: number;
};

export type MorphoMarketListItem = {
  uniqueKey: string;
  lltvWad: string;
  lltvPercent: number;
  loanAsset: { symbol: string; decimals: number; address: string };
  collateralAsset: { symbol: string; address: string };
  supplyAssetsUsd: number | null;
  borrowAssetsUsd: number | null;
  utilization: number | null;
};

export type MorphoMarketsPageResult = {
  pageInfo: { count: number; countTotal: number };
  items: MorphoMarketListItem[];
};

const MARKETS_PAGE_QUERY = `
query MorphoMarketsPage($first: Int!, $skip: Int!, $chainId: Int!) {
  markets(
    first: $first
    skip: $skip
    orderBy: SupplyAssetsUsd
    orderDirection: Desc
    where: { chainId_in: [$chainId], listed: true }
  ) {
    pageInfo {
      count
      countTotal
    }
    items {
      uniqueKey
      lltv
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
}
`;

type GqlAsset = { symbol: string; decimals: number; address: string };
type GqlCollateral = { symbol: string; address: string };

type GqlMarketRow = {
  uniqueKey: string;
  lltv: string;
  /** API can return null for edge / idle-style rows */
  loanAsset: GqlAsset | null;
  collateralAsset: GqlCollateral | null;
  state: {
    supplyAssetsUsd: number | null;
    borrowAssetsUsd: number | null;
    utilization: number | null;
  } | null;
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

type GqlResponse = {
  markets: {
    pageInfo: { count: number; countTotal: number };
    items: GqlMarketRow[];
  };
};

function lltvWadToPercent(lltvWad: string): number {
  const w = BigInt(lltvWad);
  return Math.round(Number((w * 10000n) / WAD)) / 100;
}

export const fetchMorphoMarketsPage = createServerFn({ method: "POST" })
  .inputValidator((input: MorphoMarketsPageInput) => {
    if (input.chainId !== mainnet.id && input.chainId !== base.id) {
      throw new Error("chainId must be Ethereum (1) or Base (8453)");
    }
    if (!Number.isFinite(input.first) || input.first < 1 || input.first > MAX_PAGE) {
      throw new Error(`first must be between 1 and ${MAX_PAGE}`);
    }
    if (!Number.isFinite(input.skip) || input.skip < 0 || input.skip > 1_000_000) {
      throw new Error("skip must be a non-negative integer");
    }
    return input;
  })
  .handler(async ({ data }): Promise<MorphoMarketsPageResult> => {
    const gql = await morphoGraphqlRequest<GqlResponse>(MARKETS_PAGE_QUERY, {
      first: data.first,
      skip: data.skip,
      chainId: data.chainId,
    });

    const { pageInfo, items } = gql.markets;
    const mapped: MorphoMarketListItem[] = items.map((row) => ({
      uniqueKey: row.uniqueKey,
      lltvWad: row.lltv,
      lltvPercent: lltvWadToPercent(row.lltv),
      loanAsset: row.loanAsset ?? FALLBACK_LOAN,
      collateralAsset: row.collateralAsset ?? FALLBACK_COLLATERAL,
      supplyAssetsUsd: row.state?.supplyAssetsUsd ?? null,
      borrowAssetsUsd: row.state?.borrowAssetsUsd ?? null,
      utilization: row.state?.utilization ?? null,
    }));

    return { pageInfo, items: mapped };
  });
