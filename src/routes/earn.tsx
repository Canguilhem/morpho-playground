import { createFileRoute } from '@tanstack/react-router'
import { useChainId } from 'wagmi'
import { MorphoVaultsList } from '../components/MorphoVaultsList'

export const Route = createFileRoute('/earn')({
  ssr: false,
  component: EarnPage,
})

function EarnPage() {
  const chainId = useChainId()
  return (
    <div className="space-y-4">
      <header className="border-b border-border pb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Earn</h1>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
          Listed MetaMorpho (V1) and Vault V2 from Morpho GraphQL. Open a vault
          for TVL and fee details, or use the home page to deposit and withdraw.
        </p>
      </header>
      <MorphoVaultsList key={`vault-catalog-${chainId}`} />
    </div>
  )
}
