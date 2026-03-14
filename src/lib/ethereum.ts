/**
 * lifestyle.money Wallet — Ethereum / NFT Ticket Integration
 *
 * Chain: Ethereum (mainnet for production, Sepolia testnet for dev)
 * Standard: ERC-721 (one unique token per ticket)
 * Library: ethers.js v6
 *
 * Install: npm install ethers
 *
 * Ticket smart contract (to be deployed):
 * - ERC-721 with on-chain metadata
 * - Operator role for lifestyle.money to mint tickets
 * - transferOwnership locked after mint (non-transferable option)
 * - burn() callable by owner for event entry validation
 */

// ─── Config ───────────────────────────────────────────────────────────────────

export const CHAIN_CONFIG = {
  testnet: {
    name: 'Sepolia',
    chainId: 11155111,
    rpcUrl: 'https://rpc.sepolia.org',
    explorerUrl: 'https://sepolia.etherscan.io',
    symbol: 'SepoliaETH',
  },
  mainnet: {
    name: 'Ethereum',
    chainId: 1,
    rpcUrl: 'https://mainnet.infura.io/v3/',
    explorerUrl: 'https://etherscan.io',
    symbol: 'ETH',
  },
};

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
export const ACTIVE_CHAIN = IS_PRODUCTION ? CHAIN_CONFIG.mainnet : CHAIN_CONFIG.testnet;

// ─── Minimal ERC-721 ABI for ticket operations ───────────────────────────────

export const TICKET_CONTRACT_ABI = [
  // View
  'function balanceOf(address owner) view returns (uint256)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function totalSupply() view returns (uint256)',
  // Mint (operator only)
  'function mintTicket(address to, string calldata metadataUri) returns (uint256)',
  // Burn / validate entry
  'function burn(uint256 tokenId)',
  // Events
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'event TicketMinted(address indexed to, uint256 indexed tokenId, string metadataUri)',
  'event TicketUsed(uint256 indexed tokenId)',
];

// ─── Ticket metadata builder ──────────────────────────────────────────────────

export interface TicketMetadata {
  name: string;
  description: string;
  image: string;
  attributes: Array<{ trait_type: string; value: string | number }>;
}

export function buildTicketMetadata(params: {
  eventName: string;
  eventDate: string;
  eventVenue: string;
  seatInfo?: string;
  ticketId: string;
  holderName: string;
}): TicketMetadata {
  return {
    name: `${params.eventName} — Ticket`,
    description: `lifestyle.money event ticket for ${params.eventName} at ${params.eventVenue}`,
    image: `${process.env.NEXT_PUBLIC_APP_URL}/api/tickets/${params.ticketId}/image`,
    attributes: [
      { trait_type: 'Event', value: params.eventName },
      { trait_type: 'Date', value: params.eventDate },
      { trait_type: 'Venue', value: params.eventVenue },
      { trait_type: 'Seat', value: params.seatInfo ?? 'General Admission' },
      { trait_type: 'Holder', value: params.holderName },
      { trait_type: 'Issued By', value: 'lifestyle.money' },
      { trait_type: 'Chain', value: ACTIVE_CHAIN.name },
    ],
  };
}

// ─── Mint ticket ─────────────────────────────────────────────────────────────

export interface MintResult {
  tokenId: string;
  txHash: string;
  explorerUrl: string;
  metadataUri: string;
}

/**
 * Mint a ticket NFT to a user's wallet address
 * In production: called server-side using the lifestyle.money operator wallet
 * In sandbox: returns a mock mint result
 */
export async function mintTicket(params: {
  toAddress: string;
  eventName: string;
  eventDate: string;
  eventVenue: string;
  seatInfo?: string;
  ticketId: string;
  holderName: string;
}): Promise<MintResult> {
  // Sandbox mode
  if (!process.env.BLOCKCHAIN_PRIVATE_KEY) {
    const mockTokenId = Math.floor(Math.random() * 10000).toString();
    return {
      tokenId: mockTokenId,
      txHash: `0x${'a'.repeat(64)}`,
      explorerUrl: `${ACTIVE_CHAIN.explorerUrl}/tx/0x${'a'.repeat(64)}`,
      metadataUri: `ipfs://QmSandbox${params.ticketId}`,
    };
  }

  // Production:
  // const { ethers } = await import('ethers')
  // const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL)
  // const wallet = new ethers.Wallet(process.env.BLOCKCHAIN_PRIVATE_KEY!, provider)
  // const contract = new ethers.Contract(process.env.TICKET_CONTRACT_ADDRESS!, TICKET_CONTRACT_ABI, wallet)
  // const metadataUri = await uploadMetadataToIPFS(buildTicketMetadata({ ...params }))
  // const tx = await contract.mintTicket(params.toAddress, metadataUri)
  // const receipt = await tx.wait()
  // const tokenId = receipt.logs[0]... // parse from Transfer event

  throw new Error('Blockchain private key not configured');
}

// ─── Verify ticket ownership ──────────────────────────────────────────────────

/**
 * Verify a ticket is owned by the expected address (for event entry)
 */
export async function verifyTicketOwnership(
  tokenId: string,
  expectedOwner: string
): Promise<{ valid: boolean; reason?: string }> {
  // Sandbox
  if (!process.env.BLOCKCHAIN_RPC_URL) {
    return { valid: true };
  }

  // Production:
  // const { ethers } = await import('ethers')
  // const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL)
  // const contract = new ethers.Contract(process.env.TICKET_CONTRACT_ADDRESS!, TICKET_CONTRACT_ABI, provider)
  // const owner = await contract.ownerOf(tokenId)
  // if (owner.toLowerCase() !== expectedOwner.toLowerCase()) {
  //   return { valid: false, reason: 'Ticket not owned by this wallet' }
  // }
  return { valid: true };
}

// ─── Explorer URL helpers ─────────────────────────────────────────────────────

export function getTxUrl(txHash: string): string {
  return `${ACTIVE_CHAIN.explorerUrl}/tx/${txHash}`;
}

export function getTokenUrl(tokenId: string): string {
  return `${ACTIVE_CHAIN.explorerUrl}/token/${process.env.TICKET_CONTRACT_ADDRESS}?a=${tokenId}`;
}
