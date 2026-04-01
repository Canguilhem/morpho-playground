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
import { useMorphoVaultsV1Page, useMorphoVaultsV2Page } from "@/queries";

const selectClass = cn(
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm",
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
  "disabled:cursor-not-allowed disabled:opacity-50",
);

function shortAddr(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

const usdCompact = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 2,
});

const PAGE_SIZES = [10, 25, 50, 100] as const;

function apyLabel(n: number | null): string {
  if (n == null) return "—";
  return `${(n * 100).toFixed(2)}%`;
}

export function MorphoVaultsList() {
  const chainId = useChainId();
  const { mutateAsync: switchChainAsync } = useSwitchChain();

  const [v1Skip, setV1Skip] = useState(0);
  const [v1Size, setV1Size] = useState<(typeof PAGE_SIZES)[number]>(25);
  const [v2Skip, setV2Skip] = useState(0);
  const [v2Size, setV2Size] = useState<(typeof PAGE_SIZES)[number]>(25);

  const v1Query = useMorphoVaultsV1Page({
    chainId,
    first: v1Size,
    skip: v1Skip,
  });
  const v2Query = useMorphoVaultsV2Page({
    chainId,
    first: v2Size,
    skip: v2Skip,
  });

  const v1Summary =
    v1Query.isLoading && !v1Query.data
      ? "Loading…"
      : v1Query.data
        ? (() => {
            const { pageInfo } = v1Query.data;
            const from = pageInfo.count === 0 ? 0 : v1Skip + 1;
            const to = v1Skip + pageInfo.count;
            return `Showing ${from}–${to} of ${pageInfo.countTotal}`;
          })()
        : "—";

  const v2Summary =
    v2Query.isLoading && !v2Query.data
      ? "Loading…"
      : v2Query.data
        ? (() => {
            const { pageInfo } = v2Query.data;
            const from = pageInfo.count === 0 ? 0 : v2Skip + 1;
            const to = v2Skip + pageInfo.count;
            return `Showing ${from}–${to} of ${pageInfo.countTotal}`;
          })()
        : "—";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Vault catalog (earn)</CardTitle>
        <CardDescription>
          Listed MetaMorpho (V1) and Vault V2 from Morpho GraphQL. Open a row
          for indexed TVL, APY, and fees — use the form below to interact on-chain.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-2">
            <Label htmlFor="vaults-catalog-chain">Chain</Label>
            <select
              id="vaults-catalog-chain"
              className={selectClass}
              value={chainId}
              onChange={(e) => {
                const id = Number(e.target.value);
                if (id === mainnet.id || id === base.id) {
                  setV1Skip(0);
                  setV2Skip(0);
                  void switchChainAsync({ chainId: id });
                }
              }}
            >
              <option value={mainnet.id}>Ethereum</option>
              <option value={base.id}>Base</option>
            </select>
          </div>
        </div>

        <section className="space-y-3">
          <h3 className="text-sm font-medium">MetaMorpho (V1)</h3>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="v1-page-size">Per page</Label>
              <select
                id="v1-page-size"
                className={selectClass}
                value={v1Size}
                onChange={(e) => {
                  setV1Skip(0);
                  setV1Size(
                    Number(e.target.value) as (typeof PAGE_SIZES)[number],
                  );
                }}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-sm text-muted-foreground">{v1Summary}</p>
          </div>
          {v1Query.error ? (
            <p className="text-sm text-destructive">{v1Query.error.message}</p>
          ) : null}
          {v1Query.data && v1Query.data.items.length > 0 ? (
            <div className="min-w-0 overflow-x-auto rounded-md border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Asset</th>
                    <th className="px-3 py-2 font-medium">TVL (USD)</th>
                    <th className="px-3 py-2 font-medium">Net APY</th>
                    <th className="px-3 py-2 font-medium">Address</th>
                  </tr>
                </thead>
                <tbody>
                  {v1Query.data.items.map((v) => (
                    <tr
                      key={v.address}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-3 py-2">
                        <Link
                          to="/vaults/$vaultAddress"
                          params={{ vaultAddress: v.address }}
                          search={{ chainId }}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {v.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {v.symbol}
                        </div>
                      </td>
                      <td className="px-3 py-2">{v.asset.symbol}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {v.totalAssetsUsd != null
                          ? usdCompact.format(v.totalAssetsUsd)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {apyLabel(v.netApy)}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        <Link
                          to="/vaults/$vaultAddress"
                          params={{ vaultAddress: v.address }}
                          search={{ chainId }}
                          className="text-primary underline-offset-4 hover:underline"
                          title={v.address}
                        >
                          {shortAddr(v.address)}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : v1Query.data &&
            v1Query.data.items.length === 0 &&
            !v1Query.isLoading ? (
            <p className="text-sm text-muted-foreground">No V1 vaults.</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={
                v1Skip <= 0 || v1Query.isLoading || v1Query.isFetching
              }
              onClick={() => setV1Skip((s) => Math.max(0, s - v1Size))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={
                !v1Query.data ||
                v1Skip + v1Query.data.pageInfo.count >=
                  v1Query.data.pageInfo.countTotal ||
                v1Query.isLoading ||
                v1Query.isFetching
              }
              onClick={() => setV1Skip((s) => s + v1Size)}
            >
              Next
            </Button>
          </div>
        </section>

        <section className="space-y-3 border-t border-border pt-6">
          <h3 className="text-sm font-medium">Vault V2</h3>
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="v2-page-size">Per page</Label>
              <select
                id="v2-page-size"
                className={selectClass}
                value={v2Size}
                onChange={(e) => {
                  setV2Skip(0);
                  setV2Size(
                    Number(e.target.value) as (typeof PAGE_SIZES)[number],
                  );
                }}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-sm text-muted-foreground">{v2Summary}</p>
          </div>
          {v2Query.error ? (
            <p className="text-sm text-destructive">{v2Query.error.message}</p>
          ) : null}
          {v2Query.data && v2Query.data.items.length > 0 ? (
            <div className="min-w-0 overflow-x-auto rounded-md border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Asset</th>
                    <th className="px-3 py-2 font-medium">TVL (USD)</th>
                    <th className="px-3 py-2 font-medium">Net APY</th>
                    <th className="px-3 py-2 font-medium">Address</th>
                  </tr>
                </thead>
                <tbody>
                  {v2Query.data.items.map((v) => (
                    <tr
                      key={v.address}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-3 py-2">
                        <Link
                          to="/vaults/$vaultAddress"
                          params={{ vaultAddress: v.address }}
                          search={{ chainId }}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {v.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {v.symbol}
                        </div>
                      </td>
                      <td className="px-3 py-2">{v.asset.symbol}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {v.totalAssetsUsd != null
                          ? usdCompact.format(v.totalAssetsUsd)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {apyLabel(v.netApy)}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        <Link
                          to="/vaults/$vaultAddress"
                          params={{ vaultAddress: v.address }}
                          search={{ chainId }}
                          className="text-primary underline-offset-4 hover:underline"
                          title={v.address}
                        >
                          {shortAddr(v.address)}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : v2Query.data &&
            v2Query.data.items.length === 0 &&
            !v2Query.isLoading ? (
            <p className="text-sm text-muted-foreground">No V2 vaults.</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={
                v2Skip <= 0 || v2Query.isLoading || v2Query.isFetching
              }
              onClick={() => setV2Skip((s) => Math.max(0, s - v2Size))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={
                !v2Query.data ||
                v2Skip + v2Query.data.pageInfo.count >=
                  v2Query.data.pageInfo.countTotal ||
                v2Query.isLoading ||
                v2Query.isFetching
              }
              onClick={() => setV2Skip((s) => s + v2Size)}
            >
              Next
            </Button>
          </div>
        </section>
      </CardContent>
    </Card>
  );
}
