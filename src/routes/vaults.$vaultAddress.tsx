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
import { formatWadPercent } from "@/lib/format-token-amount";
import { useMorphoVaultGraphqlDetail } from "@/queries";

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

function wadFeeLabel(wad: string | null): string {
  if (wad === null) return "—";
  try {
    return formatWadPercent(BigInt(wad));
  } catch {
    return wad;
  }
}

function apyPct(n: number | null): string {
  if (n == null) return "—";
  return `${(n * 100).toFixed(2)}%`;
}

export const Route = createFileRoute("/vaults/$vaultAddress")({
  validateSearch: parseChainSearch,
  ssr: false,
  component: VaultDetailPage,
});

function VaultDetailPage() {
  const { vaultAddress } = Route.useParams();
  const search = Route.useSearch();
  const walletChain = useChainId();
  const chainId = search.chainId ?? walletChain;
  const chainOk = chainId === mainnet.id || chainId === base.id;

  const detailQuery = useMorphoVaultGraphqlDetail({
    chainId,
    address: vaultAddress,
    enabled: chainOk,
  });

  const chainLabel =
    chainId === mainnet.id ? "Ethereum" : chainId === base.id ? "Base" : null;

  const v = detailQuery.data?.vault;

  return (
    <div className="space-y-4">
      <header className="border-b border-border pb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Vault (earn)</h1>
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
        <p className="text-sm text-muted-foreground">Loading vault…</p>
      ) : detailQuery.error ? (
        <p className="text-sm text-destructive">{detailQuery.error.message}</p>
      ) : !v ? (
        <Card>
          <CardHeader>
            <CardTitle>Not found</CardTitle>
            <CardDescription>
              No MetaMorpho (V1) or Vault V2 contract at this address on the
              selected chain in the Morpho index.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{v.name}</CardTitle>
              <Badge variant="secondary">{v.symbol}</Badge>
              <Badge variant="outline">
                {v.kind === "v1" ? "MetaMorpho (V1)" : "Vault V2"}
              </Badge>
              {v.listed ? (
                <Badge variant="secondary">Listed</Badge>
              ) : (
                <Badge variant="outline">Not listed</Badge>
              )}
            </div>
            <CardDescription>
              Net APY {apyPct(v.netApy)} · indexed TVL and fee parameters
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Vault address
                </dt>
                <dd className="mt-1 break-all font-mono text-xs">{v.address}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Underlying asset
                </dt>
                <dd className="mt-1">
                  {v.asset.symbol}{" "}
                  <span className="break-all font-mono text-xs text-muted-foreground">
                    {v.asset.address}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Asset decimals
                </dt>
                <dd className="mt-1 tabular-nums">{v.asset.decimals}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Total assets (raw)
                </dt>
                <dd className="mt-1 break-all font-mono text-xs">
                  {v.totalAssets}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Total supply (shares)
                </dt>
                <dd className="mt-1 break-all font-mono text-xs">
                  {v.totalSupply}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  TVL (USD)
                </dt>
                <dd className="mt-1 tabular-nums">
                  {v.totalAssetsUsd != null
                    ? usdFull.format(v.totalAssetsUsd)
                    : "—"}
                </dd>
              </div>
              {v.kind === "v1" ? (
                <>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Performance fee (interest)
                    </dt>
                    <dd className="mt-1">{wadFeeLabel(v.performanceFeeWad)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Curator
                    </dt>
                    <dd className="mt-1 break-all font-mono text-xs">
                      {v.curator ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Fee recipient
                    </dt>
                    <dd className="mt-1 break-all font-mono text-xs">
                      {v.feeRecipient ?? "—"}
                    </dd>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Performance fee
                    </dt>
                    <dd className="mt-1">
                      {wadFeeLabel(v.performanceFeeWad)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Management fee
                    </dt>
                    <dd className="mt-1">
                      {wadFeeLabel(v.managementFeeWad)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Performance fee recipient
                    </dt>
                    <dd className="mt-1 break-all font-mono text-xs">
                      {v.performanceFeeRecipient ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Management fee recipient
                    </dt>
                    <dd className="mt-1 break-all font-mono text-xs">
                      {v.managementFeeRecipient ?? "—"}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
