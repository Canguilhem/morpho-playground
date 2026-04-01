import { createFileRoute } from "@tanstack/react-router";
import { useChainId } from "wagmi";
import { base, mainnet } from "wagmi/chains";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useMorphoMarketDetail } from "@/queries";

const usdFull = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

function parseChainSearch(raw: Record<string, unknown>): { chainId?: number } {
  const c = raw.chainId;
  if (c === undefined || c === null || c === "") {
    return {};
  }
  const n = typeof c === "number" ? c : Number(c);
  if (n === mainnet.id || n === base.id) {
    return { chainId: n };
  }
  return {};
}

export const Route = createFileRoute("/markets/$marketId")({
  validateSearch: parseChainSearch,
  ssr: false,
  component: MarketDetailPage,
});

function MarketDetailPage() {
  const { marketId } = Route.useParams();
  const search = Route.useSearch();
  const walletChain = useChainId();
  const chainId = search.chainId ?? walletChain;
  const chainOk = chainId === mainnet.id || chainId === base.id;

  const detailQuery = useMorphoMarketDetail({
    chainId,
    uniqueKey: marketId,
    enabled: chainOk,
  });

  const chainLabel =
    chainId === mainnet.id ? "Ethereum" : chainId === base.id ? "Base" : null;

  return (
    <div className="space-y-4">
      <header className="border-b border-border pb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Lending market (borrow)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {chainLabel ? (
            <>
              Chain: {chainLabel}{" "}
              <span className="font-mono text-xs">({chainId})</span>
            </>
          ) : (
            "Unsupported chain — switch wallet to Ethereum or Base."
          )}
        </p>
      </header>

      {!chainOk ? (
        <p className="text-sm text-muted-foreground">
          This page needs <code className="text-foreground">chainId</code> in the
          URL (e.g. <code className="text-foreground">?chainId=8453</code>) or a
          connected wallet on Ethereum / Base.
        </p>
      ) : detailQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading market…</p>
      ) : detailQuery.error ? (
        <p className="text-sm text-destructive">{detailQuery.error.message}</p>
      ) : !detailQuery.data?.market ? (
        <Card>
          <CardHeader>
            <CardTitle>Not found</CardTitle>
            <CardDescription>
              No Morpho market matches this id on the selected chain.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>
                {detailQuery.data.market.collateralAsset.symbol} /{" "}
                {detailQuery.data.market.loanAsset.symbol}
              </CardTitle>
              {detailQuery.data.market.listed ? (
                <Badge variant="secondary">Listed</Badge>
              ) : (
                <Badge variant="outline">Not listed</Badge>
              )}
            </div>
            <CardDescription>
              LLTV {detailQuery.data.market.lltvPercent.toFixed(2)}% · borrow
              market from Morpho GraphQL
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Unique key
                </dt>
                <dd className="mt-1 break-all font-mono text-xs">
                  {detailQuery.data.market.uniqueKey}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  LLTV (WAD)
                </dt>
                <dd className="mt-1 font-mono text-xs">
                  {detailQuery.data.market.lltvWad}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Utilization
                </dt>
                <dd className="mt-1 tabular-nums">
                  {detailQuery.data.market.utilization != null
                    ? `${(detailQuery.data.market.utilization * 100).toFixed(2)}%`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Supply (USD)
                </dt>
                <dd className="mt-1 tabular-nums">
                  {detailQuery.data.market.supplyAssetsUsd != null
                    ? usdFull.format(detailQuery.data.market.supplyAssetsUsd)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Borrow (USD)
                </dt>
                <dd className="mt-1 tabular-nums">
                  {detailQuery.data.market.borrowAssetsUsd != null
                    ? usdFull.format(detailQuery.data.market.borrowAssetsUsd)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Loan asset
                </dt>
                <dd className="mt-1">
                  {detailQuery.data.market.loanAsset.symbol}{" "}
                  <span className="break-all font-mono text-xs text-muted-foreground">
                    {detailQuery.data.market.loanAsset.address}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Collateral asset
                </dt>
                <dd className="mt-1">
                  {detailQuery.data.market.collateralAsset.symbol}{" "}
                  <span className="break-all font-mono text-xs text-muted-foreground">
                    {detailQuery.data.market.collateralAsset.address}
                  </span>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
