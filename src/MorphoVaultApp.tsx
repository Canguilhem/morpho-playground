import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  type Address,
  erc20Abi,
  erc4626Abi,
  isAddress,
  maxUint256,
  parseUnits,
} from "viem";
import {
  useChainId,
  useConnection,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { base, mainnet } from "wagmi/chains";
import { VaultAllocationPie } from "@/components/VaultAllocationPie";
import {
  VaultV1AllocationTable,
  VaultV2LiquidityTable,
} from "@/components/VaultAllocationTables";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatTokenAmountCompact,
  formatWadPercent,
} from "@/lib/format-token-amount";
import { cn } from "@/lib/utils";
import { morphoVaultSnapshotKeys, useMorphoVaultSnapshot } from "@/queries";

const selectClass = cn(
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm",
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
  "disabled:cursor-not-allowed disabled:opacity-50",
);

const PRESETS = {
  "mainnet-usdc-v1": {
    label: "Ethereum · USDC · MetaMorpho (example)",
    v1: "0xBEEF01735c132Ada46AA9aA4c54623cAA92A64CB" as Address,
    chainId: mainnet.id,
  },
  "mainnet-v2": {
    label: "Ethereum · Vault V2 (example)",
    v2: "0x04422053aDDbc9bB2759b248B574e3FCA76Bc145" as Address,
    chainId: mainnet.id,
  },
} as const;

type PresetKey = keyof typeof PRESETS;

function shortAddr(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

/** Long market / adapter ids */
function shortId(h: string) {
  if (h.length <= 18) return h;
  return `${h.slice(0, 10)}…${h.slice(-6)}`;
}

export function MorphoVaultApp() {
  const queryClient = useQueryClient();
  const chainId = useChainId();
  const { address, isConnected } = useConnection();
  const { mutateAsync: switchChainAsync } = useSwitchChain();

  const [version, setVersion] = useState<"v1" | "v2">("v1");
  const [vaultInput, setVaultInput] = useState(PRESETS["mainnet-usdc-v1"].v1!);
  const [presetKey, setPresetKey] = useState<PresetKey | "custom">(
    "mainnet-usdc-v1",
  );
  const [depositStr, setDepositStr] = useState("");
  const [withdrawStr, setWithdrawStr] = useState("");
  const vaultAddress = isAddress(vaultInput) ? vaultInput : undefined;

  const snapshotQuery = useMorphoVaultSnapshot({
    chainId,
    vaultAddress,
    version,
    userAddress: address,
  });

  const snapshot = snapshotQuery.data;
  const vaultLoading = snapshotQuery.isLoading;
  const vaultError = snapshotQuery.error;

  const vaultEntity = snapshot
    ? {
        name: snapshot.vault.name,
        symbol: snapshot.vault.symbol,
        asset: snapshot.vault.asset,
        totalAssets: BigInt(snapshot.vault.totalAssets),
        totalSupply: BigInt(snapshot.vault.totalSupply),
        decimals: snapshot.vault.decimals,
      }
    : undefined;

  const assetDecimals = snapshot?.vault.assetDecimals ?? 18;
  const shareDecimals = snapshot?.vault.decimals ?? 18;

  const assetBalance = snapshot?.userPosition
    ? BigInt(snapshot.userPosition.assetBalance)
    : 0n;
  const shareBalance = snapshot?.userPosition
    ? BigInt(snapshot.userPosition.shareBalance)
    : 0n;
  const erc20Allowance = snapshot?.userPosition
    ? BigInt(snapshot.userPosition.allowance)
    : 0n;

  const {
    mutateAsync: writeContractAsync,
    data: txHash,
    isPending,
    error: writeError,
  } = useWriteContract();

  const { isLoading: confirming, isSuccess: confirmed } =
    useWaitForTransactionReceipt({
      hash: txHash,
    });

  const invalidateSnapshot = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: morphoVaultSnapshotKeys.root,
    });
  }, [queryClient]);

  useEffect(() => {
    if (confirmed) invalidateSnapshot();
  }, [confirmed, invalidateSnapshot]);

  const needsApprove = useMemo(() => {
    if (!depositStr || !assetDecimals) return false;
    try {
      const amt = parseUnits(depositStr, assetDecimals);
      return erc20Allowance < amt;
    } catch {
      return false;
    }
  }, [depositStr, erc20Allowance, assetDecimals]);

  const handleApprove = async () => {
    if (!vaultEntity || !vaultAddress || !depositStr || !address) return;
    const amt = parseUnits(depositStr, assetDecimals);
    await writeContractAsync({
      address: vaultEntity.asset,
      abi: erc20Abi,
      functionName: "approve",
      args: [vaultAddress, amt > erc20Allowance ? maxUint256 : amt],
    });
  };

  const handleDeposit = async () => {
    if (!vaultAddress || !address || !depositStr) return;
    const assets = parseUnits(depositStr, assetDecimals);
    await writeContractAsync({
      address: vaultAddress,
      abi: erc4626Abi,
      functionName: "deposit",
      args: [assets, address],
    });
    setDepositStr("");
  };

  const handleRedeemMax = async () => {
    if (!vaultAddress || !address || shareBalance === 0n) return;
    await writeContractAsync({
      address: vaultAddress,
      abi: erc4626Abi,
      functionName: "redeem",
      args: [shareBalance, address, address],
    });
  };

  const handleWithdrawAssets = async () => {
    if (!vaultAddress || !address || !withdrawStr) return;
    const assets = parseUnits(withdrawStr, assetDecimals);
    await writeContractAsync({
      address: vaultAddress,
      abi: erc4626Abi,
      functionName: "withdraw",
      args: [assets, address, address],
    });
    setWithdrawStr("");
  };

  const applyPreset = (key: PresetKey | "custom") => {
    setPresetKey(key);
    if (key === "custom") return;
    const p = PRESETS[key];
    setVersion("v1" in p ? "v1" : "v2");
    setVaultInput("v1" in p ? p.v1 : p.v2);
    void switchChainAsync({ chainId: p.chainId });
  };

  const busy = isPending || confirming;

  const v1AllocationPieSlices = useMemo(() => {
    if (!snapshot?.allocations || snapshot.allocations.kind !== "v1") return [];
    return snapshot.allocations.markets
      .filter((m) => BigInt(m.supplyAssets) > 0n)
      .map((m) => ({
        key: m.marketId,
        label: m.label,
        value: BigInt(m.supplyAssets),
      }));
  }, [snapshot]);

  const v2AllocationPieSlices = useMemo(() => {
    if (!snapshot?.allocations || snapshot.allocations.kind !== "v2") return [];
    return snapshot.allocations.liquidityAllocations
      .filter((r) => BigInt(r.allocation) > 0n)
      .map((r) => ({
        key: r.id,
        label: shortId(r.id),
        value: BigInt(r.allocation),
      }));
  }, [snapshot]);

  const versionAutoResolved =
    snapshot?.meta.requestedVersion !== snapshot?.meta.resolvedVersion;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Interact with a vault</CardTitle>
          <CardDescription>
            Choose chain and version, then enter a vault address (from the{" "}
            <Link
              to="/earn"
              className="text-primary underline-offset-4 hover:underline"
            >
              earn catalog
            </Link>{" "}
            or any ERC-4626 Morpho vault).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="chain">Chain</Label>
              <select
                id="chain"
                className={selectClass}
                value={chainId}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id === mainnet.id || id === base.id) {
                    void switchChainAsync({ chainId: id });
                  }
                }}
              >
                <option value={mainnet.id}>Ethereum</option>
                <option value={base.id}>Base</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="preset">Preset</Label>
              <select
                id="preset"
                className={selectClass}
                value={presetKey}
                onChange={(e) =>
                  applyPreset(e.target.value as PresetKey | "custom")
                }
              >
                {(Object.keys(PRESETS) as PresetKey[]).map((k) => (
                  <option key={k} value={k}>
                    {PRESETS[k].label}
                  </option>
                ))}
                <option value="custom">Custom address</option>
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <span className="text-sm font-medium">Vault version</span>
            <div className="flex w-fit rounded-md border border-input p-0.5">
              <Button
                type="button"
                variant={version === "v1" ? "secondary" : "ghost"}
                size="sm"
                className="rounded-sm"
                onClick={() => setVersion("v1")}
              >
                V1 MetaMorpho
              </Button>
              <Button
                type="button"
                variant={version === "v2" ? "secondary" : "ghost"}
                size="sm"
                className="rounded-sm"
                onClick={() => setVersion("v2")}
              >
                Vault V2
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="vault">Vault address</Label>
            <Input
              id="vault"
              value={vaultInput}
              onChange={(e) => {
                setPresetKey("custom");
                setVaultInput(e.target.value as Address);
              }}
              placeholder="0x…"
              spellCheck={false}
            />
          </div>
          {vaultAddress &&
          chainId !== mainnet.id &&
          presetKey !== "custom" &&
          PRESETS[presetKey].chainId === mainnet.id ? (
            <p className="text-sm text-amber-500">
              This preset is on Ethereum — switch chain or pick a Base vault.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Vault data</CardTitle>
          {/* <CardDescription>Fetched on the server via Morpho SDK + your RPC.</CardDescription> */}
        </CardHeader>
        <CardContent className="space-y-3">
          {vaultLoading ? (
            <p className="text-sm text-muted-foreground">Loading vault…</p>
          ) : null}
          {vaultError ? (
            <p className="text-sm text-destructive">
              Not found, verify parameters (chain, version, address).
            </p>
          ) : null}
          {versionAutoResolved && snapshot ? (
            <p className="text-sm text-amber-500">
              Loaded as{" "}
              {snapshot.meta.resolvedVersion === "v1"
                ? "V1 MetaMorpho"
                : "Vault V2"}{" "}
              — the toggle was{" "}
              {snapshot.meta.requestedVersion === "v1" ? "V1" : "V2"}.
            </p>
          ) : null}
          {vaultEntity && snapshot ? (
            <>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Name / symbol
                  </dt>
                  <dd className="mt-0.5">
                    {vaultEntity.name ?? "—"} · {vaultEntity.symbol ?? "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Underlying asset
                  </dt>
                  <dd className="mt-0.5 break-all font-mono text-xs">
                    {vaultEntity.asset}
                  </dd>
                </div>
                {snapshot.vault.curator ||
                snapshot.vault.feeWad != null ||
                snapshot.vault.performanceFeeWad != null ? (
                  <div className="rounded-lg border border-border bg-muted/25 p-3 sm:col-span-2">
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Curator & fees
                    </p>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      {snapshot.vault.curator ? (
                        <div className="sm:col-span-2">
                          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Curator
                          </dt>
                          <dd
                            className="mt-0.5 font-mono text-xs"
                            title={snapshot.vault.curator}
                          >
                            {shortAddr(snapshot.vault.curator)}
                          </dd>
                        </div>
                      ) : null}
                      {snapshot.vault.feeWad != null ? (
                        <>
                          <div>
                            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                              Performance fee
                            </dt>
                            <dd className="mt-0.5">
                              {formatWadPercent(BigInt(snapshot.vault.feeWad))}{" "}
                              <span className="text-muted-foreground">
                                on interest
                              </span>
                            </dd>
                          </div>
                          {snapshot.vault.feeRecipient ? (
                            <div>
                              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                Fee recipient
                              </dt>
                              <dd
                                className="mt-0.5 font-mono text-xs"
                                title={snapshot.vault.feeRecipient}
                              >
                                {shortAddr(snapshot.vault.feeRecipient)}
                              </dd>
                            </div>
                          ) : null}
                        </>
                      ) : null}
                      {snapshot.vault.performanceFeeWad != null ? (
                        <>
                          <div>
                            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                              Performance fee
                            </dt>
                            <dd className="mt-0.5">
                              {formatWadPercent(
                                BigInt(snapshot.vault.performanceFeeWad),
                              )}
                            </dd>
                          </div>
                          {snapshot.vault.managementFeeWad != null ? (
                            <div>
                              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                Management fee
                              </dt>
                              <dd className="mt-0.5">
                                {formatWadPercent(
                                  BigInt(snapshot.vault.managementFeeWad),
                                )}
                              </dd>
                            </div>
                          ) : null}
                          {snapshot.vault.performanceFeeRecipient ? (
                            <div>
                              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                Performance fee recipient
                              </dt>
                              <dd
                                className="mt-0.5 font-mono text-xs"
                                title={snapshot.vault.performanceFeeRecipient}
                              >
                                {shortAddr(
                                  snapshot.vault.performanceFeeRecipient,
                                )}
                              </dd>
                            </div>
                          ) : null}
                          {snapshot.vault.managementFeeRecipient ? (
                            <div>
                              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                Management fee recipient
                              </dt>
                              <dd
                                className="mt-0.5 font-mono text-xs"
                                title={snapshot.vault.managementFeeRecipient}
                              >
                                {shortAddr(
                                  snapshot.vault.managementFeeRecipient,
                                )}
                              </dd>
                            </div>
                          ) : null}
                        </>
                      ) : null}
                    </dl>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Total assets
                  </dt>
                  <dd className="mt-0.5">
                    {formatTokenAmountCompact(
                      vaultEntity.totalAssets,
                      assetDecimals,
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Total supply (shares)
                  </dt>
                  <dd className="mt-0.5">
                    {formatTokenAmountCompact(
                      vaultEntity.totalSupply,
                      shareDecimals,
                    )}
                  </dd>
                </div>
              </dl>
              {snapshot?.allocations ? (
                <div className="space-y-3 border-t border-border pt-3">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Vault allocation
                  </h3>
                  {snapshot.allocations.kind === "v1" ? (
                    <div className="space-y-2 text-sm">
                      <div className="space-y-1">
                        <p className="text-muted-foreground">
                          Supply queue:{" "}
                          {snapshot.allocations.supplyQueue.length} market(s) ·
                          Withdraw queue:{" "}
                          {snapshot.allocations.withdrawQueue.length} market(s)
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Supply queue sets deposit allocation order; withdraw
                          queue sets withdrawal routing. Rows match withdraw-queue
                          markets.
                        </p>
                      </div>
                      {snapshot.allocations.markets.length === 0 ? (
                        <p className="text-muted-foreground">
                          No withdraw-queue market allocations loaded.
                        </p>
                      ) : (
                        <div className="grid gap-6 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:items-start">
                          {v1AllocationPieSlices.length > 0 ? (
                            <VaultAllocationPie
                              slices={v1AllocationPieSlices}
                              assetDecimals={assetDecimals}
                              title="Deployed supply (non-zero)"
                              detailPanel={
                                <VaultV1AllocationTable
                                  markets={snapshot.allocations.markets}
                                  assetDecimals={assetDecimals}
                                />
                              }
                            />
                          ) : null}
                          <div className="min-w-0 overflow-x-auto rounded-md border border-border">
                            <VaultV1AllocationTable
                              markets={snapshot.allocations.markets}
                              assetDecimals={assetDecimals}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2 text-sm">
                      {snapshot.allocations.liquidityAllocations.length === 0 ? (
                        <p className="text-muted-foreground">
                          No liquidity adapter allocations (or not exposed for
                          this vault shape).
                        </p>
                      ) : (
                        <div className="grid gap-6 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)] lg:items-start">
                          {v2AllocationPieSlices.length > 0 ? (
                            <VaultAllocationPie
                              slices={v2AllocationPieSlices}
                              assetDecimals={assetDecimals}
                              title="Adapter allocation (non-zero)"
                              detailPanel={
                                <VaultV2LiquidityTable
                                  rows={
                                    snapshot.allocations.liquidityAllocations
                                  }
                                  assetDecimals={assetDecimals}
                                />
                              }
                            />
                          ) : null}
                          <div className="min-w-0 overflow-x-auto rounded-md border border-border">
                            <VaultV2LiquidityTable
                              rows={snapshot.allocations.liquidityAllocations}
                              assetDecimals={assetDecimals}
                            />
                          </div>
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Allocation and absolute cap are in underlying asset
                        units; relative cap is a WAD ratio of vault TVL (100% =
                        1e18). Unlimited absolute caps show as “Unlimited”.
                      </p>
                    </div>
                  )}
                </div>
              ) : null}
            </>
          ) : !vaultLoading && vaultAddress ? (
            <p className="text-sm text-muted-foreground">No vault data.</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your position</CardTitle>
          <CardDescription>
            Balances from the latest server snapshot.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isConnected ? (
            <p className="text-sm text-muted-foreground">
              Connect a wallet to deposit or withdraw.
            </p>
          ) : (
            <dl className="grid gap-3 text-sm">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Wallet asset balance
                </dt>
                <dd className="mt-0.5">
                  {formatTokenAmountCompact(assetBalance, assetDecimals)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Vault shares
                </dt>
                <dd className="mt-0.5">
                  {formatTokenAmountCompact(shareBalance, shareDecimals)}
                </dd>
              </div>
            </dl>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ERC-4626 actions</CardTitle>
          <CardDescription>
            Approve underlying, then{" "}
            <code className="text-foreground">deposit</code>,{" "}
            <code className="text-foreground">withdraw</code>, or{" "}
            <code className="text-foreground">redeem</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Deposit</h3>
            <Input
              type="text"
              inputMode="decimal"
              placeholder={`Amount (asset, ${assetDecimals} decimals)`}
              value={depositStr}
              onChange={(e) => setDepositStr(e.target.value)}
              disabled={!isConnected || !vaultEntity}
            />
            <div className="flex flex-wrap gap-2">
              {needsApprove ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!isConnected || busy || !depositStr}
                  onClick={() => void handleApprove()}
                >
                  Approve asset
                </Button>
              ) : null}
              <Button
                type="button"
                disabled={!isConnected || busy || !depositStr || needsApprove}
                onClick={() => void handleDeposit()}
              >
                Deposit
              </Button>
            </div>
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Withdraw</h3>
            <Input
              type="text"
              inputMode="decimal"
              placeholder={`Asset amount to withdraw (${assetDecimals} decimals)`}
              value={withdrawStr}
              onChange={(e) => setWithdrawStr(e.target.value)}
              disabled={!isConnected || !vaultEntity}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={!isConnected || busy || shareBalance === 0n}
                onClick={() => void handleRedeemMax()}
              >
                Redeem all shares
              </Button>
              <Button
                type="button"
                disabled={!isConnected || busy || !withdrawStr}
                onClick={() => void handleWithdrawAssets()}
              >
                Withdraw amount
              </Button>
            </div>
          </div>
          {txHash ? (
            <p className="font-mono text-xs text-muted-foreground">
              Tx: {txHash.slice(0, 10)}…{" "}
              {confirming ? "(confirming)" : confirmed ? "(confirmed)" : ""}
            </p>
          ) : null}
          {writeError ? (
            <p className="text-sm text-destructive">{writeError.message}</p>
          ) : null}
        </CardContent>
      </Card>

      <footer className="text-sm text-muted-foreground">
        <a
          href="https://docs.morpho.org/build/earn/tutorials/assets-flow/"
          className="text-primary underline-offset-4 hover:underline"
        >
          Morpho: deposits & withdrawals
        </a>
        {" · "}
        <a
          href="https://docs.morpho.org/tools/offchain/sdks/get-started/"
          className="text-primary underline-offset-4 hover:underline"
        >
          Morpho SDKs
        </a>
      </footer>
    </>
  );
}
