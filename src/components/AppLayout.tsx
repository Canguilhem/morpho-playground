import { Link, Outlet } from "@tanstack/react-router";
import {
  useChainId,
  useConnect,
  useConnectors,
  useConnection,
  useDisconnect,
} from "wagmi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function shortAddr(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

function AppHeader() {
  const chainId = useChainId();
  const { address, isConnected, status } = useConnection();
  const connectors = useConnectors();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: disconnect } = useDisconnect();

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <Link
            to="/"
            className="flex gap-4 rounded-md outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-lg font-bold text-primary-foreground">
              M
            </div>
            <div className="min-w-0 text-left">
              <p className="text-lg font-semibold tracking-tight">Morpho demo</p>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Earn vaults · borrow markets
              </p>
            </div>
          </Link>
          <nav
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
            aria-label="Main"
          >
            <Link
              to="/earn"
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              activeProps={{ className: 'font-medium text-foreground' }}
            >
              Earn
            </Link>
            <Link
              to="/markets"
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              activeProps={{ className: 'font-medium text-foreground' }}
            >
              Markets
            </Link>
          </nav>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {isConnected && address ? (
            <>
              <Badge variant="secondary" className="font-mono text-xs">
                {shortAddr(address)}
              </Badge>
              <Badge variant="muted">chain {chainId}</Badge>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => disconnect()}
              >
                Disconnect
              </Button>
            </>
          ) : (
            <Button
              type="button"
              disabled={!connectors[0] || status === "connecting"}
              onClick={() =>
                connectors[0] && connectAsync({ connector: connectors[0] })
              }
            >
              {status === "connecting" ? "Connecting…" : "Connect wallet"}
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

/**
 * Global chrome: shared header + main region for {@link Outlet}.
 * Used from `__root.tsx` so every route renders inside the same shell.
 */
export function AppLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-8 pb-16">
        <Outlet />
      </main>
    </div>
  );
}
