# The Praise Board

A decentralized tipping dApp for Ifeoma's bus-timetable site. Built with Solidity, Hardhat, Ethers.js, and React. 
Donations and notes are recorded directly on the Ethereum Sepolia testnet.

## Architecture

Wallet (MetaMask) → Sepolia Contract (`PraiseBoard.sol`) → `TipSent` Event Emitted → Frontend Query+Subscription → Supporter Wall

*The wall acts entirely as a reflection of on-chain event logs. There is no centralized DB or API gatekeeping the donations.*

## Features
- **Decentralized Wall**: Sourced 100% from decoded `TipSent` event logs (Historical + Live Subscription).
- **On-chain Validation**: Note length is enforced on-chain to max 280 bytes.
- **Secure Withdrawal**: Only the owner (deployer) can withdraw. Uses Checks-Effects-Interactions pattern + ReentrancyGuard.
- **No Committed Secrets**: Strict use of `.env` files for RPC URLs and private keys.
- **Granular Error Handling**: Specifically handles MetaMask User Rejection (4001).

## Deployed Contract Information
- **Network**: Ethereum Sepolia
- **Chain ID**: 11155111
- **Contract Address**: `0x7ef512Ff2Edbc1B5d7f2B0c4cf6fAA05D98bdEE8`
- **Explorer Link**: [0x7ef512Ff2Edbc1B5d7f2B0c4cf6fAA05D98bdEE8](https://sepolia.etherscan.io/address/0x7ef512Ff2Edbc1B5d7f2B0c4cf6fAA05D98bdEE8)
- **Owner Address**: `0x165691CBe9913FD569e082621A0842C9FEF93148`

## Prerequisites
- Node.js (v18+)
- MetaMask wallet with Sepolia ETH

## Setup & Run Locally

1. **Install dependencies**
   ```bash
   npm install
   cd frontend
   npm install
   ```

2. **Environment Variables**
   Create a `.env` file in the project root:
   ```bash
   SEPOLIA_RPC_URL=your_quicknode_or_alchemy_url
   DEPLOYER_PRIVATE_KEY=your_private_key
   ```
   *NEVER commit real secrets. Make sure `.env` is in your `.gitignore`.*

3. **Compile Contracts**
   ```bash
   npx hardhat compile
   ```

4. **Run Tests**
   ```bash
   npx hardhat test
   ```

5. **Deploy to Sepolia**
   ```bash
   npx hardhat run scripts/deploy.js --network sepolia
   ```
   *Copy the deployed address to `frontend/src/config/contract.js`.*

6. **Start Frontend**
   ```bash
   cd frontend
   npm run dev
   ```

## User Flow
1. **Connect**: Click "Connect Wallet" and connect MetaMask.
2. **Network**: Switch to Sepolia testnet.
3. **Tip**: Enter an amount and a short note (max 280 bytes).
4. **Confirm**: Confirm the transaction in MetaMask.
5. **Wait**: The app waits for the receipt and verifies success.
6. **Live Update**: The frontend decodes the emitted `TipSent` event and appends it to the wall live!
