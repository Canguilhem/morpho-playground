import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useChainId, useSwitchChain } from "wagmi";
import { base, mainnet } from "wagmi/chains";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useMorphoMarketsPage } from "@/queries";

const selectClass = cn(
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm",
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
  "disabled:cursor-not-allowed disabled:opacity-50",
);

function shortId(h: string) {
  if (h.length <= 18) return h;
  return `${h.slice(0, 10)}…${h.slice(-6)}`;
}

const usdCompact = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 2,
});

const MARKETS_PAGE_SIZES = [10, 25, 50, 100] as const;

export function MorphoMarketsList() {
  const chainId = useChainId();
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const [marketsSkip, setMarketsSkip] = useState(0);
  const [marketsPageSize, setMarketsPageSize] = useState<
    (typeof MARKETS_PAGE_SIZES)[number]
  >(25);

  const marketsPageQuery = useMorphoMarketsPage({
    chainId,
    first: marketsPageSize,
    skip: marketsSkip,
  });

  let marketsPageSummary = "—";
  if (marketsPageQuery.isLoading) {
    marketsPageSummary = "Loading…";
  } else if (marketsPageQuery.data) {
    const { pageInfo } = marketsPageQuery.data;
    const from = pageInfo.count === 0 ? 0 : marketsSkip + 1;
    const to = marketsSkip + pageInfo.count;
    marketsPageSummary = `Showing ${from}–${to} of ${pageInfo.countTotal}`;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lending markets (borrow)</CardTitle>
        <CardDescription>
          Borrow-side Morpho Blue markets (indexed via GraphQL). Vaults above
          allocate into these; open a row for supply/borrow metrics and ids.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-2">
            <Label htmlFor="markets-chain">Chain</Label>
            <select
              id="markets-chain"
              className={selectClass}
              value={chainId}
              onChange={(e) => {
                const id = Number(e.target.value);
                if (id === mainnet.id || id === base.id) {
                  setMarketsSkip(0);
                  void switchChainAsync({ chainId: id });
                }
              }}
            >
              <option value={mainnet.id}>Ethereum</option>
              <option value={base.id}>Base</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="markets-page-size">Per page</Label>
            <select
              id="markets-page-size"
              className={selectClass}
              value={marketsPageSize}
              onChange={(e) => {
                setMarketsSkip(0);
                setMarketsPageSize(
                  Number(e.target.value) as (typeof MARKETS_PAGE_SIZES)[number],
                );
              }}
            >
              {MARKETS_PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <p className="text-sm text-muted-foreground">{marketsPageSummary}</p>
        </div>
        {marketsPageQuery.error ? (
          <p className="text-sm text-destructive">
            {marketsPageQuery.error.message}
          </p>
        ) : null}
        {marketsPageQuery.data && marketsPageQuery.data.items.length > 0 ? (
          <div className="min-w-0 overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Market</th>
                  <th className="px-3 py-2 font-medium">LLTV</th>
                  <th className="px-3 py-2 font-medium">Supply (USD)</th>
                  <th className="px-3 py-2 font-medium">Util.</th>
                  <th className="px-3 py-2 font-medium">Id</th>
                </tr>
              </thead>
              <tbody>
                {marketsPageQuery.data.items.map((m) => (
                  <tr
                    key={m.uniqueKey}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-3 py-2">
                      <Link
                        to="/markets/$marketId"
                        params={{ marketId: m.uniqueKey }}
                        search={{ chainId }}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        {m.collateralAsset?.symbol ?? "—"} /{" "}
                        {m.loanAsset?.symbol ?? "—"}
                      </Link>
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {m.lltvPercent.toFixed(2)}%
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {m.supplyAssetsUsd != null
                        ? usdCompact.format(m.supplyAssetsUsd)
                        : "—"}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      {m.utilization != null
                        ? `${(m.utilization * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td className="max-w-[140px] truncate px-3 py-2 font-mono text-xs">
                      <Link
                        to="/markets/$marketId"
                        params={{ marketId: m.uniqueKey }}
                        search={{ chainId }}
                        className="text-primary underline-offset-4 hover:underline"
                        title={m.uniqueKey}
                      >
                        {shortId(m.uniqueKey)}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : marketsPageQuery.data &&
          marketsPageQuery.data.items.length === 0 &&
          !marketsPageQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">No markets in range.</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={
              marketsSkip <= 0 ||
              marketsPageQuery.isLoading ||
              marketsPageQuery.isFetching
            }
            onClick={() =>
              setMarketsSkip((s) => Math.max(0, s - marketsPageSize))
            }
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={
              !marketsPageQuery.data ||
              marketsSkip + marketsPageQuery.data.pageInfo.count >=
                marketsPageQuery.data.pageInfo.countTotal ||
              marketsPageQuery.isLoading ||
              marketsPageQuery.isFetching
            }
            onClick={() => setMarketsSkip((s) => s + marketsPageSize)}
          >
            Next
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
