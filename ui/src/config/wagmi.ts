import { createConfig, http } from 'wagmi';
import { sepolia } from 'wagmi/chains';
import { coinbaseWallet, injected } from 'wagmi/connectors';

const rpcUrl = 'https://ethereum-sepolia.publicnode.com';

export const config = createConfig({
  chains: [sepolia],
  transports: {
    [sepolia.id]: http(rpcUrl),
  },
  connectors: [
    injected({ shimDisconnect: true }),
    coinbaseWallet({ appName: 'Dark Oracle', jsonRpcUrl: rpcUrl }),
  ],
  ssr: false,
});
