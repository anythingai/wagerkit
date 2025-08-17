// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./interfaces/IRouterClient.sol";
import "./interfaces/Client.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title PayoutManager
 * @notice CCIP payout sender for Chain A
 * @dev Handles cross-chain payout requests using Chainlink CCIP
 */
contract PayoutManager is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice The CCIP router address
    IRouterClient private s_router;

    /// @notice Counter for generating unique payout references
    uint256 private _payoutCounter;

    /// @notice Mapping of payout references to payout details
    mapping(bytes32 => PayoutDetails) public payouts;

    /// @notice Struct to store payout details
    struct PayoutDetails {
        address to;
        uint256 amount;
        uint64 dstSelector;
        address token;
        bytes32 messageId;
        uint256 timestamp;
        bool sent;
    }

    /// @notice Emitted when a payout request is made
    /// @param to The recipient address on destination chain
    /// @param amount The payout amount
    /// @param dstSelector The destination chain selector
    /// @param ref The unique payout reference
    /// @param messageId The CCIP message ID
    event PayoutRequested(
        address indexed to,
        uint256 amount,
        uint64 dstSelector,
        bytes32 indexed ref,
        bytes32 indexed messageId
    );

    /// @notice Emitted when a payout is sent successfully
    /// @param ref The payout reference
    /// @param messageId The CCIP message ID
    event PayoutSent(bytes32 indexed ref, bytes32 indexed messageId);

    /// @notice Error thrown when router address is invalid
    error InvalidRouter();

    /// @notice Error thrown when payout amount is zero
    error InvalidPayoutAmount();

    /// @notice Error thrown when recipient address is zero
    error InvalidRecipient();

    /// @notice Error thrown when destination chain selector is invalid
    error InvalidDestinationChain();

    /// @notice Error thrown when token address is invalid
    error InvalidTokenAddress();

    /// @notice Error thrown when payout reference does not exist
    error PayoutNotFound();

    /// @notice Error thrown when payout was already sent
    error PayoutAlreadySent();

    /// @notice Error thrown when insufficient balance
    error InsufficientBalance();

    /// @notice Error thrown when insufficient allowance
    error InsufficientAllowance();

    /// @notice Error thrown when CCIP fee is insufficient
    error InsufficientCCIPFee();

    /**
     * @param router The CCIP router address
     * @param initialOwner The initial owner address
     */
    constructor(address router, address initialOwner) Ownable(initialOwner) {
        if (router == address(0)) revert InvalidRouter();
        s_router = IRouterClient(router);
    }

    /**
     * @notice Request a cross-chain payout
     * @param to The recipient address on destination chain
     * @param amount The payout amount (in token's smallest unit)
     * @param dstSelector The destination chain selector
     * @param token The token address to send (address(0) for native token)
     * @return ref The unique payout reference
     */
    function requestPayout(
        address to,
        uint256 amount,
        uint64 dstSelector,
        address token
    ) external payable nonReentrant returns (bytes32 ref) {
        if (to == address(0)) revert InvalidRecipient();
        if (amount == 0) revert InvalidPayoutAmount();
        if (dstSelector == 0) revert InvalidDestinationChain();

        // Generate unique payout reference
        unchecked {
            _payoutCounter++;
        }
        ref = keccak256(abi.encodePacked(
            to,
            amount,
            dstSelector,
            token,
            _payoutCounter,
            block.timestamp
        ));

        // Prepare CCIP message
        Client.EVM2AnyMessage memory message;
        
        if (token == address(0)) {
            // Native token transfer
            if (msg.value < amount) revert InsufficientBalance();
            
            message = Client.EVM2AnyMessage({
                receiver: abi.encode(to),
                data: abi.encode(ref, amount),
                tokenAmounts: new Client.EVMTokenAmount[](0),
                extraArgs: Client._argsToBytes(Client.EVMExtraArgsV1({gasLimit: 200000})),
                feeToken: address(0) // Pay fees in native token
            });
        } else {
            // ERC20 token transfer
            IERC20 erc20Token = IERC20(token);
            
            // Check allowance and balance
            if (erc20Token.allowance(msg.sender, address(this)) < amount) {
                revert InsufficientAllowance();
            }
            
            // Transfer tokens from sender
            erc20Token.safeTransferFrom(msg.sender, address(this), amount);
            
            // Approve router to spend tokens
            erc20Token.approve(address(s_router), amount);
            
            Client.EVMTokenAmount[] memory tokenAmounts = new Client.EVMTokenAmount[](1);
            tokenAmounts[0] = Client.EVMTokenAmount({
                token: token,
                amount: amount
            });
            
            message = Client.EVM2AnyMessage({
                receiver: abi.encode(to),
                data: abi.encode(ref, amount),
                tokenAmounts: tokenAmounts,
                extraArgs: Client._argsToBytes(Client.EVMExtraArgsV1({gasLimit: 200000})),
                feeToken: address(0) // Pay fees in native token
            });
        }

        // Get the fee required to send the CCIP message
        uint256 fees = s_router.getFee(dstSelector, message);
        
        if (token == address(0)) {
            // For native token, check if we have enough for both amount and fees
            if (msg.value < amount + fees) revert InsufficientCCIPFee();
        } else {
            // For ERC20, check if we have enough native token for fees
            if (msg.value < fees) revert InsufficientCCIPFee();
        }

        // Send the CCIP message
        bytes32 messageId = s_router.ccipSend{value: fees}(dstSelector, message);

        // Store payout details
        payouts[ref] = PayoutDetails({
            to: to,
            amount: amount,
            dstSelector: dstSelector,
            token: token,
            messageId: messageId,
            timestamp: block.timestamp,
            sent: true
        });

        emit PayoutRequested(to, amount, dstSelector, ref, messageId);
        emit PayoutSent(ref, messageId);

        // Return excess native tokens if any
        if (token == address(0) && msg.value > amount + fees) {
            payable(msg.sender).transfer(msg.value - amount - fees);
        } else if (token != address(0) && msg.value > fees) {
            payable(msg.sender).transfer(msg.value - fees);
        }

        return ref;
    }

    /**
     * @notice Get fee estimate for CCIP message
     * @param to The recipient address
     * @param amount The amount to send
     * @param dstSelector The destination chain selector
     * @param token The token address (address(0) for native)
     * @return fee The estimated fee in native token
     */
    function getFeeEstimate(
        address to,
        uint256 amount,
        uint64 dstSelector,
        address token
    ) external view returns (uint256 fee) {
        Client.EVM2AnyMessage memory message;
        
        if (token == address(0)) {
            message = Client.EVM2AnyMessage({
                receiver: abi.encode(to),
                data: abi.encode(bytes32(0), amount),
                tokenAmounts: new Client.EVMTokenAmount[](0),
                extraArgs: Client._argsToBytes(Client.EVMExtraArgsV1({gasLimit: 200000})),
                feeToken: address(0)
            });
        } else {
            Client.EVMTokenAmount[] memory tokenAmounts = new Client.EVMTokenAmount[](1);
            tokenAmounts[0] = Client.EVMTokenAmount({
                token: token,
                amount: amount
            });
            
            message = Client.EVM2AnyMessage({
                receiver: abi.encode(to),
                data: abi.encode(bytes32(0), amount),
                tokenAmounts: tokenAmounts,
                extraArgs: Client._argsToBytes(Client.EVMExtraArgsV1({gasLimit: 200000})),
                feeToken: address(0)
            });
        }
        
        return s_router.getFee(dstSelector, message);
    }

    /**
     * @notice Get payout details
     * @param ref The payout reference
     * @return details The payout details
     */
    function getPayoutDetails(bytes32 ref) external view returns (PayoutDetails memory details) {
        return payouts[ref];
    }

    /**
     * @notice Get the current payout counter
     * @return The current payout counter value
     */
    function getPayoutCounter() external view returns (uint256) {
        return _payoutCounter;
    }

    /**
     * @notice Emergency withdrawal function (owner only)
     * @param token The token to withdraw (address(0) for native)
     * @param amount The amount to withdraw
     * @param to The address to send the funds to
     */
    function emergencyWithdraw(
        address token,
        uint256 amount,
        address to
    ) external onlyOwner {
        if (token == address(0)) {
            payable(to).transfer(amount);
        } else {
            IERC20(token).safeTransfer(to, amount);
        }
    }

    /**
     * @notice Get the router address
     * @return The CCIP router address
     */
    function getRouter() external view returns (address) {
        return address(s_router);
    }

    /// @notice Allow contract to receive native tokens
    receive() external payable {}
}