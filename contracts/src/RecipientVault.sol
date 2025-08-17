// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./interfaces/CCIPReceiver.sol";
import "./interfaces/Client.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title RecipientVault
 * @notice CCIP receiver for cross-chain payouts on Chain B
 * @dev Handles incoming CCIP messages and distributes funds to recipients
 */
contract RecipientVault is CCIPReceiver, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice Counter for tracking received payouts
    uint256 private _payoutCounter;

    /// @notice Mapping of payout references to payout details
    mapping(bytes32 => PayoutReceived) public receivedPayouts;

    /// @notice Mapping of allowed source chain selectors
    mapping(uint64 => bool) public allowedSourceChains;

    /// @notice Mapping of allowed senders on source chains
    mapping(address => bool) public allowedSenders;

    /// @notice Struct to store received payout details
    struct PayoutReceived {
        bytes32 ref;
        address recipient;
        uint256 amount;
        address token;
        uint64 sourceChain;
        address sourceSender;
        uint256 timestamp;
        bool distributed;
        bytes32 messageId;
    }

    /// @notice Emitted when a payout is received via CCIP
    /// @param ref The payout reference from source chain
    /// @param recipient The recipient address
    /// @param amount The payout amount
    /// @param token The token address (address(0) for native)
    /// @param messageId The CCIP message ID
    event PayoutReceivedEvent(
        bytes32 indexed ref,
        address indexed recipient,
        uint256 amount,
        address token,
        bytes32 indexed messageId
    );

    /// @notice Emitted when a payout is distributed to recipient
    /// @param ref The payout reference
    /// @param recipient The recipient address
    /// @param amount The distributed amount
    /// @param token The token address
    event PayoutDistributed(
        bytes32 indexed ref,
        address indexed recipient,
        uint256 amount,
        address token
    );

    /// @notice Emitted when a payout distribution fails
    /// @param ref The payout reference
    /// @param recipient The intended recipient
    /// @param reason The failure reason
    event PayoutDistributionFailed(
        bytes32 indexed ref,
        address indexed recipient,
        string reason
    );

    /// @notice Error thrown when source chain is not allowed
    error UnauthorizedSourceChain();

    /// @notice Error thrown when sender is not allowed
    error UnauthorizedSender();

    /// @notice Error thrown when message data is malformed
    error MalformedMessageData();

    /// @notice Error thrown when payout reference already exists
    error PayoutAlreadyExists();

    /// @notice Error thrown when payout was already distributed
    error PayoutAlreadyDistributed();

    /// @notice Error thrown when payout reference does not exist
    error PayoutNotFound();

    /// @notice Error thrown when distribution fails
    error DistributionFailed();

    /**
     * @param router The CCIP router address
     * @param owner The contract owner address
     */
    constructor(address router, address owner) CCIPReceiver(router) Ownable(owner) {}

    /**
     * @notice Add an allowed source chain
     * @param chainSelector The chain selector to allow
     */
    function addAllowedSourceChain(uint64 chainSelector) external onlyOwner {
        allowedSourceChains[chainSelector] = true;
    }

    /**
     * @notice Remove an allowed source chain
     * @param chainSelector The chain selector to remove
     */
    function removeAllowedSourceChain(uint64 chainSelector) external onlyOwner {
        allowedSourceChains[chainSelector] = false;
    }

    /**
     * @notice Add an allowed sender
     * @param sender The sender address to allow
     */
    function addAllowedSender(address sender) external onlyOwner {
        allowedSenders[sender] = true;
    }

    /**
     * @notice Remove an allowed sender
     * @param sender The sender address to remove
     */
    function removeAllowedSender(address sender) external onlyOwner {
        allowedSenders[sender] = false;
    }

    /**
     * @notice Internal function to handle received CCIP messages
     * @param any2EvmMessage The CCIP message
     */
    function _ccipReceive(Client.Any2EVMMessage memory any2EvmMessage) internal override {
        // Check if source chain is allowed
        if (!allowedSourceChains[any2EvmMessage.sourceChainSelector]) {
            revert UnauthorizedSourceChain();
        }

        // Decode sender address
        address sender = abi.decode(any2EvmMessage.sender, (address));
        
        // Check if sender is allowed
        if (!allowedSenders[sender]) {
            revert UnauthorizedSender();
        }

        // Decode message data
        (bytes32 ref, uint256 amount) = abi.decode(any2EvmMessage.data, (bytes32, uint256));
        
        if (ref == bytes32(0)) revert MalformedMessageData();

        // Decode recipient from receiver field (encoded as bytes)
        address recipient = abi.decode(abi.encodePacked(any2EvmMessage.receiver), (address));

        // Process the received payout
        _processReceivedPayout(
            ref,
            recipient,
            amount,
            any2EvmMessage.destTokenAmounts,
            any2EvmMessage.sourceChainSelector,
            sender,
            any2EvmMessage.messageId
        );
    }

    /**
     * @notice Process the received payout
     * @param ref The payout reference
     * @param recipient The recipient address
     * @param amount The payout amount
     * @param tokenAmounts The received token amounts
     * @param sourceChain The source chain selector
     * @param sourceSender The source sender address
     * @param messageId The CCIP message ID
     */
    function _processReceivedPayout(
        bytes32 ref,
        address recipient,
        uint256 amount,
        Client.EVMTokenAmount[] memory tokenAmounts,
        uint64 sourceChain,
        address sourceSender,
        bytes32 messageId
    ) internal {
        // Check if payout already exists
        if (receivedPayouts[ref].recipient != address(0)) revert PayoutAlreadyExists();

        unchecked {
            _payoutCounter++;
        }

        address token = address(0); // Default to native token
        uint256 receivedAmount = amount;

        // Handle token transfers
        if (tokenAmounts.length > 0) {
            // For simplicity, handle the first token in the array
            Client.EVMTokenAmount memory tokenAmount = tokenAmounts[0];
            token = tokenAmount.token;
            receivedAmount = tokenAmount.amount;
        }

        // Store payout details
        receivedPayouts[ref] = PayoutReceived({
            ref: ref,
            recipient: recipient,
            amount: receivedAmount,
            token: token,
            sourceChain: sourceChain,
            sourceSender: sourceSender,
            timestamp: block.timestamp,
            distributed: false,
            messageId: messageId
        });

        emit PayoutReceivedEvent(ref, recipient, receivedAmount, token, messageId);

        // Automatically distribute the payout
        _distributePayout(ref);
    }

    /**
     * @notice Internal function to distribute a payout
     * @param ref The payout reference
     */
    function _distributePayout(bytes32 ref) internal nonReentrant {
        PayoutReceived storage payout = receivedPayouts[ref];
        
        if (payout.recipient == address(0)) revert PayoutNotFound();
        if (payout.distributed) revert PayoutAlreadyDistributed();

        bool success = false;
        string memory failureReason = "";

        if (payout.token == address(0)) {
            // Distribute native token
            (success, ) = payable(payout.recipient).call{value: payout.amount}("");
            if (!success) {
                failureReason = "Native transfer failed";
            }
        } else {
            // Distribute ERC20 token
            try IERC20(payout.token).transfer(payout.recipient, payout.amount) {
                success = true;
            } catch {
                failureReason = "ERC20 transfer failed";
                success = false;
            }
        }

        if (success) {
            payout.distributed = true;
            emit PayoutDistributed(ref, payout.recipient, payout.amount, payout.token);
        } else {
            emit PayoutDistributionFailed(ref, payout.recipient, failureReason);
        }
    }

    /**
     * @notice Manually distribute a payout (in case automatic distribution failed)
     * @param ref The payout reference
     */
    function manualDistributePayout(bytes32 ref) external nonReentrant {
        _distributePayout(ref);
    }

    /**
     * @notice Batch distribute multiple payouts
     * @param refs Array of payout references to distribute
     */
    function batchDistributePayouts(bytes32[] calldata refs) external nonReentrant {
        for (uint256 i = 0; i < refs.length; i++) {
            try this._distributePayoutExternal(refs[i]) {
                // Success - payout distributed
            } catch {
                // Failed - continue with next payout
                continue;
            }
        }
    }

    /**
     * @notice External wrapper for _distributePayout (for try-catch in batch)
     * @param ref The payout reference
     */
    function _distributePayoutExternal(bytes32 ref) external {
        require(msg.sender == address(this), "Internal function");
        _distributePayout(ref);
    }

    /**
     * @notice Transfer funds directly to a recipient (manual payout)
     * @param to The recipient address
     * @param amount The amount to transfer
     * @param token The token address (address(0) for native)
     */
    function transfer(address to, uint256 amount, address token) external onlyOwner nonReentrant {
        if (token == address(0)) {
            payable(to).transfer(amount);
        } else {
            IERC20(token).safeTransfer(to, amount);
        }
    }

    /**
     * @notice Get received payout details
     * @param ref The payout reference
     * @return payout The payout details
     */
    function getReceivedPayout(bytes32 ref) external view returns (PayoutReceived memory payout) {
        return receivedPayouts[ref];
    }

    /**
     * @notice Get the current payout counter
     * @return The current payout counter value
     */
    function getPayoutCounter() external view returns (uint256) {
        return _payoutCounter;
    }

    /**
     * @notice Check if a source chain is allowed
     * @param chainSelector The chain selector to check
     * @return Whether the chain is allowed
     */
    function isAllowedSourceChain(uint64 chainSelector) external view returns (bool) {
        return allowedSourceChains[chainSelector];
    }

    /**
     * @notice Check if a sender is allowed
     * @param sender The sender address to check
     * @return Whether the sender is allowed
     */
    function isAllowedSender(address sender) external view returns (bool) {
        return allowedSenders[sender];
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

    /// @notice Allow contract to receive native tokens
    receive() external payable {}
}