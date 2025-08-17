// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./Client.sol";

/**
 * @title IRouterClient
 * @notice Mock interface for Chainlink CCIP Router Client
 * @dev This is a simplified mock for MVP purposes
 */
interface IRouterClient {
    /**
     * @notice Send a cross-chain message
     * @param destinationChainSelector The destination chain selector
     * @param message The CCIP message
     * @return messageId The message ID
     */
    function ccipSend(
        uint64 destinationChainSelector,
        Client.EVM2AnyMessage memory message
    ) external payable returns (bytes32 messageId);

    /**
     * @notice Get the fee for sending a message
     * @param destinationChainSelector The destination chain selector
     * @param message The CCIP message
     * @return fee The fee required
     */
    function getFee(
        uint64 destinationChainSelector,
        Client.EVM2AnyMessage memory message
    ) external view returns (uint256 fee);
}