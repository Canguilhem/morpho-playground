import { createConfig, fallback, http, injected } from 'wagmi'
import { base, mainnet } from 'wagmi/chains'

/**
 * Browser transports: public RPCs only — no Alchemy key in the bundle.
 * Morpho vault reads run on the server (see `fetchMorphoVaultSnapshot`).
 */
const mainnetHttp = http('https://ethereum.publicnode.com', { batch: true })

const baseHttpPrimary = http('https://base-rpc.publicnode.com', { batch: true })
const baseHttpFallback = http('https://mainnet.base.org', { batch: true })

export const config = createConfig({
  chains: [mainnet, base],
  connectors: [injected()],
  transports: {
    [mainnet.id]: mainnetHttp,
    [base.id]: fallback([baseHttpPrimary, baseHttpFallback]),
  },
})

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}
