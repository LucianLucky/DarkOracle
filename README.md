# DarkOracle

DarkOracle is an encrypted prediction market built on Zama FHEVM. A creator publishes a prediction with 2-4 options,
participants vote with fully encrypted choices, and anyone can finalize a market to make the aggregated result publicly
decryptable. Individual votes remain private while the final outcome becomes verifiable and public.

## Project Goals

- Enable prediction markets without exposing individual votes.
- Keep all tally data on-chain and encrypted until finalization.
- Make finalization permissionless so results cannot be censored.
- Provide a clean, production-oriented frontend that uses real encrypted data end-to-end.

## Problems This Project Solves

- **Privacy in voting**: Traditional prediction markets expose voter choices or rely on trusted off-chain servers. This
  project keeps individual selections encrypted on-chain.
- **Integrity of results**: Encrypted tallies are stored on-chain, preventing off-chain manipulation.
- **Censorship resistance**: Anyone can finalize a prediction when the market ends.
- **Trust minimization**: No operator can read or modify votes without following the protocol.

## Key Advantages

- **End-to-end encryption**: Votes are encrypted using Zama FHEVM, keeping individual choices private.
- **On-chain encrypted tallies**: Each option's count is stored on-chain in encrypted form.
- **Publicly decryptable results**: Finalization triggers public decryption of the final counts.
- **Permissionless finalization**: Any user can end a market and reveal results.
- **Deterministic outcome**: Results are generated from the on-chain encrypted state, not a separate database.

## Core User Flows

1. **Create prediction**
   - Creator sets a prediction name and 2-4 options.
   - The prediction is stored on-chain with metadata and encrypted counters.
2. **Vote**
   - A voter selects exactly one option.
   - The selection is encrypted and submitted on-chain.
   - The encrypted counters update with FHE operations.
3. **Finalize**
   - Anyone can finalize a prediction.
   - The encrypted counts are made publicly decryptable.
   - Results become visible and verifiable.

## Technical Architecture

- **Smart contracts (Hardhat)**:
  - Prediction creation and lifecycle management.
  - Encrypted voting and encrypted tally updates.
  - Finalization to make results publicly decryptable.
- **Zama FHEVM integration**:
  - Encrypted inputs for votes.
  - Encrypted counters for each option.
  - Public decryption on finalization.
- **Frontend (React + Vite)**:
  - Wallet connection via RainbowKit.
  - Read calls using viem.
  - Write calls using ethers.
  - ABI copied from `deployments/sepolia` into UI source (no JSON files).

## Privacy and Security Model

- **Private data**:
  - Individual voter selections remain encrypted on-chain.
- **Public data**:
  - Prediction metadata (title, options, timestamps).
  - Finalized decrypted tallies.
- **Threat assumptions**:
  - The protocol relies on Zama FHEVM guarantees for ciphertext confidentiality.
  - Network actors cannot infer individual votes from encrypted counters.
- **View functions**:
  - View functions do not depend on `msg.sender`, ensuring consistent results regardless of caller.

## Limitations and Tradeoffs

- Encrypted operations are more expensive than plain storage updates.
- The number of options is small (2-4) to balance cost and usability.
- Finalization makes results public; individual votes remain private.

## Tech Stack

- **Smart contracts**: Solidity + Hardhat
- **FHE layer**: Zama FHEVM
- **Frontend**: React + Vite + RainbowKit
- **Web3**: viem (reads) + ethers (writes)
- **Package manager**: npm

## Repository Structure

```
dark-oracle/
├── contracts/           # Smart contracts
├── deploy/              # Deployment scripts
├── deployments/         # Deployment artifacts and ABI sources
├── tasks/               # Hardhat tasks
├── test/                # Test suites
├── ui/                  # Frontend app (React + Vite)
├── hardhat.config.ts    # Hardhat configuration
└── README.md            # Project documentation
```

## Setup and Usage

### Prerequisites

- Node.js 20+
- npm

### Install Dependencies

```bash
npm install
```

### Environment Variables

Create a `.env` at the repo root:

```bash
PRIVATE_KEY=<sepolia_private_key_without_0x>
INFURA_API_KEY=<infura_project_id>
ETHERSCAN_API_KEY=<optional_for_verify>
```

### Compile and Test

```bash
npm run compile
npm test
```

### Local Development (Contracts)

```bash
npx hardhat node
npx hardhat deploy --network localhost
```

### Deploy to Sepolia

```bash
npx hardhat deploy --network sepolia
```

### Frontend Notes

- The frontend reads data via viem and writes via ethers.
- The UI embeds the ABI generated from `deployments/sepolia`.
- The UI does not use localhost networks, localStorage, or environment variables.
- The UI does not import root-level files.

## Scripts

| Script             | Description              |
| ------------------ | ------------------------ |
| `npm run compile`  | Compile all contracts    |
| `npm run test`     | Run all tests            |
| `npm run coverage` | Generate coverage report |
| `npm run lint`     | Run linting checks       |
| `npm run clean`    | Clean build artifacts    |

## Future Roadmap

- Add configurable prediction time windows and optional deadlines.
- Add richer analytics after finalization (total voters, participation rates).
- Improve gas efficiency for encrypted counter updates.
- Add better indexing for large lists of predictions.
- Formal security review focused on encrypted voting flows.
- Expand UI for mobile-first interaction and accessibility.
- Explore additional networks or L2 deployment targets.

## License

BSD-3-Clause-Clear. See `LICENSE`.
