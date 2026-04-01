import { createServerFn } from "@tanstack/react-start";
import { base, mainnet } from "viem/chains";
import { morphoGraphqlRequest } from "@/server/morphoGraphql";

const MAX_PAGE = 250;

export type MorphoVaultsV1PageInput = {
  chainId: number;
  first: number;
  skip: number;
};

export type MorphoVaultV1ListItem = {
  address: string;
  name: string;
  symbol: string;
  listed: boolean;
  asset: { symbol: string; address: string };
  totalAssetsUsd: number | null;
  netApy: number | null;
};

export type MorphoVaultsV1PageResult = {
  pageInfo: { count: number; countTotal: number };
  items: MorphoVaultV1ListItem[];
};

const QUERY = `
query MorphoVaultsV1Page($first: Int!, $skip: Int!, $chainId: Int!) {
  vaults(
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
      asset {
        symbol
        address
      }
      state {
        totalAssetsUsd
        netApy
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
  asset: { symbol: string; address: string } | null;
  state: { totalAssetsUsd: number | null; netApy: number | null } | null;
};

type GqlResponse = {
  vaults: {
    pageInfo: { count: number; countTotal: number };
    items: GqlRow[];
  };
};

const FALLBACK_ASSET = { symbol: "—", address: "" };

export const fetchMorphoVaultsV1Page = createServerFn({ method: "POST" })
  .inputValidator((input: MorphoVaultsV1PageInput) => {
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
  .handler(async ({ data }): Promise<MorphoVaultsV1PageResult> => {
    const gql = await morphoGraphqlRequest<GqlResponse>(QUERY, {
      first: data.first,
      skip: data.skip,
      chainId: data.chainId,
    });

    const { pageInfo, items } = gql.vaults;
    const mapped: MorphoVaultV1ListItem[] = items.map((row) => ({
      address: row.address.toLowerCase(),
      name: row.name,
      symbol: row.symbol,
      listed: row.listed,
      asset: row.asset ?? FALLBACK_ASSET,
      totalAssetsUsd: row.state?.totalAssetsUsd ?? null,
      netApy: row.state?.netApy ?? null,
    }));

    return { pageInfo, items: mapped };
  });
