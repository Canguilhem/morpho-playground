import { createServerFn } from "@tanstack/react-start";
import { base, mainnet } from "viem/chains";
import { morphoGraphqlRequest } from "@/server/morphoGraphql";

const MAX_PAGE = 250;

export type MorphoVaultsV2PageInput = {
  chainId: number;
  first: number;
  skip: number;
};

export type MorphoVaultV2ListItem = {
  address: string;
  name: string;
  symbol: string;
  listed: boolean;
  asset: { symbol: string; address: string };
  totalAssetsUsd: number | null;
  netApy: number | null;
};

export type MorphoVaultsV2PageResult = {
  pageInfo: { count: number; countTotal: number };
  items: MorphoVaultV2ListItem[];
};

const QUERY = `
query MorphoVaultsV2Page($first: Int!, $skip: Int!, $chainId: Int!) {
  vaultV2s(
    first: $first
    skip: $skip
    orderBy: TotalAssetsUsd
    orderDirection: Desc
    where: { chainId_in: [$chainId], listed: true }
  ) {
    pageInfo {
      count
      countTotal
    }
    items {
      address
      name
      symbol
      listed
      totalAssetsUsd
      netApy
      asset {
        symbol
        address
      }
    }
  }
}
`;

type GqlRow = {
  address: string;
  name: string;
  symbol: string;
  listed: boolean;
  totalAssetsUsd: number | null;
  netApy: number | null;
  asset: { symbol: string; address: string } | null;
};

type GqlResponse = {
  vaultV2s: {
    pageInfo: { count: number; countTotal: number };
    items: GqlRow[];
  };
};

const FALLBACK_ASSET = { symbol: "—", address: "" };

export const fetchMorphoVaultsV2Page = createServerFn({ method: "POST" })
  .inputValidator((input: MorphoVaultsV2PageInput) => {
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
  .handler(async ({ data }): Promise<MorphoVaultsV2PageResult> => {
    const gql = await morphoGraphqlRequest<GqlResponse>(QUERY, {
      first: data.first,
      skip: data.skip,
      chainId: data.chainId,
    });

    const { pageInfo, items } = gql.vaultV2s;
    const mapped: MorphoVaultV2ListItem[] = items.map((row) => ({
      address: row.address.toLowerCase(),
      name: row.name,
      symbol: row.symbol,
      listed: row.listed,
      asset: row.asset ?? FALLBACK_ASSET,
      totalAssetsUsd: row.totalAssetsUsd ?? null,
      netApy: row.netApy ?? null,
    }));

    return { pageInfo, items: mapped };
  });
