import { createFileRoute } from '@tanstack/react-router'
import { useChainId } from 'wagmi'
import { MorphoMarketsList } from '../components/MorphoMarketsList'

export const Route = createFileRoute('/markets')({
  ssr: false,
  component: MarketsPage,
})

function MarketsPage() {
  const chainId = useChainId()
  return (
    <div className="space-y-4">
      <header className="border-b border-border pb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Markets</h1>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
          Borrow-side Morpho Blue markets from the index. Rows link to supply,
          borrow, and utilization for each market.
        </p>
      </header>
      <MorphoMarketsList key={`markets-${chainId}`} />
    </div>
  )
}
