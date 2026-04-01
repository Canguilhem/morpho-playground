import * as React from "react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { formatTokenAmountCompact } from "@/lib/format-token-amount";

export type VaultAllocationPieSlice = {
  key: string;
  label: string;
  value: bigint;
};

const SLICE_HUES = [199, 152, 280, 32, 12, 172, 265, 48, 310, 85];

function slicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy + r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy + r * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

export function VaultAllocationPie({
  slices,
  assetDecimals,
  title = "Supply mix",
  detailPanel,
}: {
  slices: VaultAllocationPieSlice[];
  assetDecimals: number;
  title?: string;
  /** Full allocation table; opens in a panel while hovering the chart */
  detailPanel?: React.ReactNode;
}) {
  const total = slices.reduce((acc, s) => acc + s.value, 0n);
  if (slices.length === 0 || total === 0n) return null;

  const totalNum = Number(total);
  if (!Number.isFinite(totalNum) || totalNum <= 0) return null;

  const cx = 50;
  const cy = 50;
  const r = 38;
  let angle = -Math.PI / 2;

  const chartBlock = (
    <div className="space-y-2">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        {detailPanel ? (
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Hover the chart for the full allocation table (caps, market ids, …).
          </p>
        ) : null}
      </div>
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
        <svg viewBox="0 0 100 100" className="size-40 shrink-0" aria-hidden>
          {slices.map((s, i) => {
            const sweep = (Number(s.value) / totalNum) * 2 * Math.PI;
            const start = angle;
            angle += sweep;
            const hue = SLICE_HUES[i % SLICE_HUES.length];
            return (
              <path
                key={s.key}
                d={slicePath(cx, cy, r, start, angle)}
                fill={`hsl(${hue} 55% 48%)`}
                className="stroke-background"
                strokeWidth={1.5}
              />
            );
          })}
        </svg>
        <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
          {slices.map((s, i) => {
            const pct = (Number(s.value) / totalNum) * 100;
            const hue = SLICE_HUES[i % SLICE_HUES.length];
            return (
              <li key={s.key} className="flex items-start gap-2">
                <span
                  className="mt-1 size-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: `hsl(${hue} 55% 48%)` }}
                />
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="font-medium text-foreground">{s.label}</span>
                  <span className="text-muted-foreground">
                    {" · "}
                    {formatTokenAmountCompact(s.value, assetDecimals)}
                    {pct >= 0.1 ? (
                      <span className="tabular-nums">
                        {" "}
                        ({pct < 10 ? pct.toFixed(1) : Math.round(pct)}%)
                      </span>
                    ) : null}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  if (!detailPanel) {
    return chartBlock;
  }

  return (
    <HoverCard openDelay={180} closeDelay={120}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          aria-label="Allocation chart — hover to open detailed table"
          className="w-full rounded-lg text-left outline-none ring-offset-background transition-colors hover:bg-muted/25 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {chartBlock}
        </button>
      </HoverCardTrigger>
      <HoverCardContent
        side="right"
        align="start"
        sideOffset={10}
        className="w-[min(92vw,32rem)] max-h-[min(78vh,600px)] overflow-hidden border-border p-0 shadow-lg"
      >
        <div className="border-b border-border bg-muted/50 px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-foreground">
            Allocation details
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
            Move the pointer over this panel to scroll. Leaving the chart and
            panel closes it.
          </p>
        </div>
        <div className="max-h-[min(62vh,480px)] overflow-auto p-2">
          {detailPanel}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
