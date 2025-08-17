// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { OApp, Origin, MessagingFee } from "@layerzerolabs/lz-evm-oapp-v2/contracts/oapp/OApp.sol";
import { OptionsBuilder } from "@layerzerolabs/lz-evm-oapp-v2/contracts/oapp/libs/OptionsBuilder.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title OAppA
 * @notice LayerZero OApp for sending hedge messages from Chain A to Chain B
 * @dev Handles cross-chain messaging for hedge requests and confirmations
 */
contract OAppA is OApp {
    using OptionsBuilder for bytes;

    /// @notice Counter for generating unique message IDs
    uint256 private _messageCounter;

    /// @notice Destination endpoint ID for Chain B
    uint32 public dstEid;

    /// @notice Gas limit for destination chain execution
    uint128 public constant GAS_LIMIT = 200000;

    /// @notice Mapping of message IDs to hedge details
    mapping(bytes32 => HedgeMessage) public hedgeMessages;

    /// @notice Struct to store hedge message details
    struct HedgeMessage {
        bytes32 msgId;
        bytes payload;
        address sender;
        uint256 timestamp;
        bool confirmed;
    }

    /// @notice Emitted when a hedge request is sent
    /// @param msgId The LayerZero message ID
    /// @param payload The hedge message payload
    /// @param sender The address that initiated the hedge request
    event HedgeRequested(bytes32 indexed msgId, bytes payload, address indexed sender);

    /// @notice Emitted when a hedge confirmation is received
    /// @param ref The original hedge reference
    /// @param data The confirmation data from Chain B
    event HedgeConfirmed(bytes32 indexed ref, bytes data);

    /// @notice Error thrown when destination endpoint ID is not set
    error InvalidDestinationEid();

    /// @notice Error thrown when message payload is empty
    error EmptyPayload();

    /// @notice Error thrown when insufficient fee is provided
    error InsufficientFee();

    /**
     * @param endpoint The LayerZero endpoint address
     * @param owner The contract owner address
     */
    constructor(address endpoint, address owner) OApp(endpoint, owner) Ownable(owner) {}

    /**
     * @notice Set the destination endpoint ID for Chain B
     * @param _dstEid The destination endpoint ID
     */
    function setDstEid(uint32 _dstEid) external onlyOwner {
        dstEid = _dstEid;
    }

    /**
     * @notice Send a hedge message to Chain B
     * @param hedgeMsg The hedge message payload
     * @return msgId The LayerZero message ID
     */
    function sendHedge(bytes calldata hedgeMsg) external payable returns (bytes32 msgId) {
        if (dstEid == 0) revert InvalidDestinationEid();
        if (hedgeMsg.length == 0) revert EmptyPayload();

        // Generate unique message ID
        unchecked {
            _messageCounter++;
        }
        msgId = keccak256(abi.encodePacked(
            msg.sender,
            hedgeMsg,
            _messageCounter,
            block.timestamp
        ));

        // Prepare the message payload
        bytes memory payload = abi.encode(msgId, hedgeMsg, msg.sender);

        // Build execution options
        bytes memory options = OptionsBuilder.newOptions().addExecutorLzReceiveOption(GAS_LIMIT, 0);

        // Quote the fee
        MessagingFee memory fee = _quote(dstEid, payload, options, false);
        
        if (msg.value < fee.nativeFee) revert InsufficientFee();

        // Store hedge message details
        hedgeMessages[msgId] = HedgeMessage({
            msgId: msgId,
            payload: hedgeMsg,
            sender: msg.sender,
            timestamp: block.timestamp,
            confirmed: false
        });

        // Send the message
        _lzSend(
            dstEid,
            payload,
            options,
            MessagingFee(msg.value, 0),
            payable(msg.sender)
        );

        emit HedgeRequested(msgId, hedgeMsg, msg.sender);

        return msgId;
    }

    /**
     * @notice Handle confirmation messages (can be called directly for MVP)
     * @param data The confirmation data
     */
    function confirm(bytes calldata data) external {
        // For MVP, we'll accept direct confirmations
        // In production, this would be more restricted
        
        // Decode the confirmation data to extract reference
        (bytes32 ref, , ) = abi.decode(
            data,
            (bytes32, bool, bytes)
        );

        // Mark as confirmed if the hedge message exists
        if (hedgeMessages[ref].sender != address(0)) {
            hedgeMessages[ref].confirmed = true;
        }

        emit HedgeConfirmed(ref, data);
    }

    /**
     * @notice Internal function to handle received messages
     * @param message The received message payload
     */
    function _lzReceive(
        Origin calldata, // origin
        bytes32, // guid
        bytes calldata message,
        address, // executor
        bytes calldata // extraData
    ) internal override {
        // Decode the received message (confirmation from Chain B)
        (bytes32 ref, , ) = abi.decode(
            message,
            (bytes32, bool, bytes)
        );

        // Mark the hedge message as confirmed
        if (hedgeMessages[ref].sender != address(0)) {
            hedgeMessages[ref].confirmed = true;
        }

        emit HedgeConfirmed(ref, message);
    }

    /**
     * @notice Quote the fee for sending a message
     * @param _dstEid The destination endpoint ID
     * @param payload The message payload
     * @param options The execution options
     * @param payInLzToken Whether to pay in LZ token
     * @return fee The messaging fee
     */
    function quote(
        uint32 _dstEid,
        bytes memory payload,
        bytes memory options,
        bool payInLzToken
    ) public view returns (MessagingFee memory fee) {
        return _quote(_dstEid, payload, options, payInLzToken);
    }

    /**
     * @notice Get hedge message details
     * @param msgId The message ID
     * @return message The hedge message details
     */
    function getHedgeMessage(bytes32 msgId) external view returns (HedgeMessage memory message) {
        return hedgeMessages[msgId];
    }

    /**
     * @notice Get the current message counter
     * @return The current message counter value
     */
    function getMessageCounter() external view returns (uint256) {
        return _messageCounter;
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
}