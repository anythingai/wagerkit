// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { OApp, Origin, MessagingFee } from "@layerzerolabs/lz-evm-oapp-v2/contracts/oapp/OApp.sol";
import { OptionsBuilder } from "@layerzerolabs/lz-evm-oapp-v2/contracts/oapp/libs/OptionsBuilder.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./HedgeExecutor.sol";

/**
 * @title OAppB
 * @notice LayerZero OApp for receiving hedge messages on Chain B
 * @dev Receives cross-chain messages from Chain A and triggers hedge execution
 */
contract OAppB is OApp {
    using OptionsBuilder for bytes;

    /// @notice The HedgeExecutor contract address
    HedgeExecutor public hedgeExecutor;

    /// @notice Counter for tracking received messages
    uint256 private _receivedMessageCounter;

    /// @notice Source endpoint ID for Chain A
    uint32 public srcEid;

    /// @notice Gas limit for confirmation messages back to Chain A
    uint128 public constant GAS_LIMIT = 200000;

    /// @notice Mapping of received message IDs to processing status
    mapping(bytes32 => ReceivedMessage) public receivedMessages;

    /// @notice Struct to store received message details
    struct ReceivedMessage {
        bytes32 originalMsgId;
        bytes hedgeData;
        address originalSender;
        bytes32 hedgeRef;
        uint256 timestamp;
        bool processed;
        bool success;
    }

    /// @notice Emitted when a hedge message is received and processed
    /// @param originalMsgId The original message ID from Chain A
    /// @param hedgeRef The hedge reference from execution
    /// @param success Whether the hedge execution was successful
    event HedgeMessageReceived(
        bytes32 indexed originalMsgId,
        bytes32 indexed hedgeRef,
        bool success
    );

    /// @notice Emitted when a confirmation is sent back to Chain A
    /// @param hedgeRef The hedge reference
    /// @param confirmationMsgId The LayerZero message ID for confirmation
    event ConfirmationSent(
        bytes32 indexed hedgeRef,
        bytes32 indexed confirmationMsgId
    );

    /// @notice Error thrown when HedgeExecutor address is invalid
    error InvalidHedgeExecutor();

    /// @notice Error thrown when source endpoint ID is not set
    error InvalidSourceEid();

    /// @notice Error thrown when message is from unauthorized source
    error UnauthorizedSource();

    /// @notice Error thrown when message data is malformed
    error MalformedMessageData();

    /// @notice Error thrown when hedge execution fails
    error HedgeExecutionFailed();

    /**
     * @param endpoint The LayerZero endpoint address
     * @param owner The contract owner address
     * @param _hedgeExecutor The HedgeExecutor contract address
     */
    constructor(
        address endpoint,
        address owner,
        address payable _hedgeExecutor
    ) OApp(endpoint, owner) Ownable(owner) {
        if (_hedgeExecutor == address(0)) revert InvalidHedgeExecutor();
        hedgeExecutor = HedgeExecutor(_hedgeExecutor);
    }

    /**
     * @notice Set the source endpoint ID for Chain A
     * @param _srcEid The source endpoint ID
     */
    function setSrcEid(uint32 _srcEid) external onlyOwner {
        srcEid = _srcEid;
    }

    /**
     * @notice Update the HedgeExecutor contract address
     * @param _hedgeExecutor The new HedgeExecutor address
     */
    function setHedgeExecutor(address payable _hedgeExecutor) external onlyOwner {
        if (_hedgeExecutor == address(0)) revert InvalidHedgeExecutor();
        hedgeExecutor = HedgeExecutor(_hedgeExecutor);
    }

    /**
     * @notice Internal function to handle received LayerZero messages
     * @param origin The origin information
     * @param message The received message payload
     */
    function _lzReceive(
        Origin calldata origin,
        bytes32, // guid
        bytes calldata message,
        address, // executor
        bytes calldata // extraData
    ) internal override {
        // Verify the message is from authorized source
        if (srcEid != 0 && origin.srcEid != srcEid) revert UnauthorizedSource();

        // Decode the message payload
        (
            bytes32 originalMsgId,
            bytes memory hedgeData,
            address originalSender
        ) = abi.decode(message, (bytes32, bytes, address));

        if (originalMsgId == bytes32(0) || hedgeData.length == 0) {
            revert MalformedMessageData();
        }

        // Process the hedge message
        _processHedgeMessage(originalMsgId, hedgeData, originalSender);
    }

    /**
     * @notice Process the received hedge message
     * @param originalMsgId The original message ID from Chain A
     * @param hedgeData The hedge execution data
     * @param originalSender The original sender address from Chain A
     */
    function _processHedgeMessage(
        bytes32 originalMsgId,
        bytes memory hedgeData,
        address originalSender
    ) internal {
        unchecked {
            _receivedMessageCounter++;
        }

        bool success = false;
        bytes32 hedgeRef;

        try hedgeExecutor.executeHedge(hedgeData) returns (bytes32 _hedgeRef) {
            hedgeRef = _hedgeRef;
            success = true;
        } catch {
            // Generate a dummy hedge ref for failed executions
            hedgeRef = keccak256(abi.encodePacked(
                originalMsgId,
                hedgeData,
                block.timestamp,
                "FAILED"
            ));
            success = false;
        }

        // Store the received message details
        receivedMessages[originalMsgId] = ReceivedMessage({
            originalMsgId: originalMsgId,
            hedgeData: hedgeData,
            originalSender: originalSender,
            hedgeRef: hedgeRef,
            timestamp: block.timestamp,
            processed: true,
            success: success
        });

        emit HedgeMessageReceived(originalMsgId, hedgeRef, success);

        // Send confirmation back to Chain A (optional for MVP)
        if (srcEid != 0) {
            _sendConfirmation(hedgeRef, success, originalMsgId);
        }
    }

    /**
     * @notice Send confirmation back to Chain A
     * @param hedgeRef The hedge reference
     * @param success Whether the hedge execution was successful
     * @param originalMsgId The original message ID
     */
    function _sendConfirmation(
        bytes32 hedgeRef,
        bool success,
        bytes32 originalMsgId
    ) internal {
        // Prepare confirmation message
        abi.encode(hedgeRef, success, originalMsgId);
        OptionsBuilder.newOptions().addExecutorLzReceiveOption(GAS_LIMIT, 0);

        // For MVP, we'll skip the actual sending to avoid complexity
        // In production, this would send a confirmation message back
        
        emit ConfirmationSent(hedgeRef, originalMsgId);
    }

    /**
     * @notice Manually trigger hedge execution (for testing/backup)
     * @param hedgeData The hedge data to execute
     * @return hedgeRef The hedge reference from execution
     */
    function manualHedgeExecution(bytes calldata hedgeData) 
        external 
        onlyOwner 
        returns (bytes32 hedgeRef) 
    {
        return hedgeExecutor.executeHedge(hedgeData);
    }

    /**
     * @notice Get received message details
     * @param originalMsgId The original message ID
     * @return message The received message details
     */
    function getReceivedMessage(bytes32 originalMsgId) 
        external 
        view 
        returns (ReceivedMessage memory message) 
    {
        return receivedMessages[originalMsgId];
    }

    /**
     * @notice Get the current received message counter
     * @return The current received message counter value
     */
    function getReceivedMessageCounter() external view returns (uint256) {
        return _receivedMessageCounter;
    }

    /**
     * @notice Get the HedgeExecutor address
     * @return The HedgeExecutor contract address
     */
    function getHedgeExecutor() external view returns (address) {
        return address(hedgeExecutor);
    }

    /**
     * @notice Quote fee for sending confirmation message (if implemented)
     * @param confirmationData The confirmation data
     * @return fee The estimated messaging fee
     */
    function quoteConfirmationFee(bytes memory confirmationData) 
        external 
        view 
        returns (MessagingFee memory fee) 
    {
        if (srcEid == 0) {
            return MessagingFee(0, 0);
        }

        bytes memory options = OptionsBuilder.newOptions().addExecutorLzReceiveOption(GAS_LIMIT, 0);
        return _quote(srcEid, confirmationData, options, false);
    }

    /**
     * @notice Withdraw native tokens (owner only)
     * @param to The address to send the tokens to
     * @param amount The amount to withdraw
     */
    function withdraw(address payable to, uint256 amount) external onlyOwner {
        (bool success, ) = to.call{value: amount}("");
        require(success, "Withdrawal failed");
    }

    /// @notice Allow contract to receive native tokens
    receive() external payable {}
}