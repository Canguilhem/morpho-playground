import { createFileRoute, Link } from '@tanstack/react-router'
import { MorphoVaultApp } from '../MorphoVaultApp'

export const Route = createFileRoute('/')({
  ssr: false,
  component: Home,
})

function Home() {
  return (
    <div className="space-y-4">
      <header className="border-b border-border pb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Morpho earn & borrow
        </h1>
        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
          Deposit and withdraw from Morpho vaults below. Browse the full{" "}
          <Link
            to="/earn"
            className="text-primary underline-offset-4 hover:underline"
          >
            vault catalog
          </Link>{" "}
          or{" "}
          <Link
            to="/markets"
            className="text-primary underline-offset-4 hover:underline"
          >
            lending markets
          </Link>{" "}
          on dedicated pages.
        </p>
      </header>
      <MorphoVaultApp />
    </div>
  )
}
