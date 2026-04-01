import { Badge } from "@/components/ui/badge";
import {
  formatTokenAmountCompact,
  formatWadPercent,
  isUnlimitedMorphoAbsoluteCap,
} from "@/lib/format-token-amount";
import type { MorphoVaultSnapshot } from "@/server/morphoVaultSnapshot";

type V1Markets = Extract<
  MorphoVaultSnapshot["allocations"],
  { kind: "v1" }
>["markets"];

type V2Rows = Extract<
  MorphoVaultSnapshot["allocations"],
  { kind: "v2" }
>["liquidityAllocations"];

export function VaultV1AllocationTable({
  markets,
  assetDecimals,
}: {
  markets: V1Markets;
  assetDecimals: number;
}) {
  return (
    <table className="w-full min-w-[20rem] text-left text-xs">
      <thead>
        <tr className="border-b border-border bg-muted/40">
          <th className="px-2 py-1.5 font-medium">Market</th>
          <th className="px-2 py-1.5 font-medium">Supply</th>
          <th className="px-2 py-1.5 font-medium">Cap</th>
          <th className="px-2 py-1.5 font-medium">On</th>
        </tr>
      </thead>
      <tbody>
        {markets.map((m) => (
          <tr
            key={m.marketId}
            className="border-b border-border/80 last:border-0"
          >
            <td className="px-2 py-1.5 align-top">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium text-foreground">{m.label}</span>
                  {m.isIdle ? (
                    <Badge
                      variant="secondary"
                      className="px-1.5 py-0 text-[10px] font-normal"
                    >
                      Idle liquidity
                    </Badge>
                  ) : m.lltvPercent != null ? (
                    <Badge
                      variant="muted"
                      className="px-1.5 py-0 text-[10px] font-normal"
                    >
                      {m.lltvPercent}% LLTV
                    </Badge>
                  ) : null}
                </div>
                <span
                  className="break-all font-mono text-[10px] text-muted-foreground"
                  title={m.marketId}
                >
                  {m.marketId}
                </span>
              </div>
            </td>
            <td className="px-2 py-1.5 whitespace-nowrap">
              {formatTokenAmountCompact(BigInt(m.supplyAssets), assetDecimals)}
            </td>
            <td className="px-2 py-1.5 whitespace-nowrap">
              {formatTokenAmountCompact(BigInt(m.cap), assetDecimals)}
            </td>
            <td className="px-2 py-1.5">{m.enabled ? "Yes" : "No"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function VaultV2LiquidityTable({
  rows,
  assetDecimals,
}: {
  rows: V2Rows;
  assetDecimals: number;
}) {
  return (
    <table className="w-full min-w-[18rem] text-left text-xs">
      <thead>
        <tr className="border-b border-border bg-muted/40">
          <th className="px-2 py-1.5 font-medium">Adapter id</th>
          <th className="px-2 py-1.5 font-medium">Allocation</th>
          <th className="px-2 py-1.5 font-medium">Abs. cap</th>
          <th className="px-2 py-1.5 font-medium">Rel. cap</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={row.id}
            className="border-b border-border/80 last:border-0"
          >
            <td
              className="max-w-[12rem] break-all px-2 py-1.5 font-mono"
              title={row.id}
            >
              {row.id}
            </td>
            <td className="px-2 py-1.5 whitespace-nowrap">
              {formatTokenAmountCompact(BigInt(row.allocation), assetDecimals)}
            </td>
            <td className="px-2 py-1.5 whitespace-nowrap">
              {isUnlimitedMorphoAbsoluteCap(BigInt(row.absoluteCap))
                ? "Unlimited"
                : formatTokenAmountCompact(
                    BigInt(row.absoluteCap),
                    assetDecimals,
                  )}
            </td>
            <td className="px-2 py-1.5 whitespace-nowrap">
              {formatWadPercent(BigInt(row.relativeCap))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
