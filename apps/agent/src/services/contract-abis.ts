/**
 * Contract ABIs for smart contract integration
 * 
 * These are simplified ABIs containing only the essential functions and events
 * needed for the agent service operations. Full ABIs would be extracted from
 * the compiled contract artifacts.
 */

export const betExecutorABI = [
  // Functions
  'function placeBet(address asset, uint256 amount, bytes calldata data) external returns (string memory ref)',
  // Events
  'event BetPlaced(address indexed user, address indexed asset, uint256 amount, bytes data, string ref)',
];

export const oAppAABI = [
  // Functions  
  'function sendHedge(bytes calldata payload) external payable returns (string memory msgId)',
  // Events
  'event HedgeRequested(string indexed msgId, bytes payload, address indexed sender)',
];

export const payoutManagerABI = [
  // Functions
  'function requestPayout(address to, uint256 amount, uint64 dstSelector, address token) external payable returns (string memory messageId)',
  // Events
  'event PayoutRequested(address indexed to, uint256 amount, uint64 indexed dstSelector, string ref, string messageId)',
];

export const hedgeExecutorABI = [
  // Functions
  'function executeHedge(bytes calldata plan) external returns (string memory ref)',
  // Events  
  'event HedgeExecuted(string indexed ref, bytes plan, address indexed executor)',
];

export const oAppBABI = [
  // Functions
  'function receiveHedge(bytes calldata payload) external',
  // Events
  'event HedgeReceived(bytes payload, address indexed sender)',
];

export const recipientVaultABI = [
  // Functions
  'function manualDistributePayout(string calldata ref) external',
  'function distributePayout(address to, uint256 amount, address token) external',
  // Events
  'event PayoutDistributed(address indexed to, uint256 amount, address indexed token, string ref)',
];

// Standard ERC20 ABI functions we might need
export const erc20ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
];

// LayerZero Endpoint ABI (minimal)
export const layerZeroEndpointABI = [
  'function send(uint32 dstEid, bytes calldata message, bytes calldata options) external payable',
  'function quote(uint32 dstEid, bytes calldata message, bytes calldata options) external view returns (uint256 nativeFee, uint256 lzTokenFee)',
];

// CCIP Router ABI (minimal)
export const ccipRouterABI = [
  'function ccipSend(uint64 destinationChainSelector, tuple(bytes receiver, bytes data, tuple(address token, uint256 amount)[] tokenAmounts, address feeToken, bytes extraArgs) message) external payable returns (bytes32 messageId)',
  'function getFee(uint64 destinationChainSelector, tuple(bytes receiver, bytes data, tuple(address token, uint256 amount)[] tokenAmounts, address feeToken, bytes extraArgs) message) external view returns (uint256 fee)',
];