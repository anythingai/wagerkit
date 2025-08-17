// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./Client.sol";

/**
 * @title CCIPReceiver
 * @notice Mock base contract for Chainlink CCIP message receivers
 * @dev This is a simplified mock for MVP purposes
 */
abstract contract CCIPReceiver {
    address public immutable i_router;

    modifier onlyRouter() {
        require(msg.sender == i_router, "Only router can call");
        _;
    }

    constructor(address router) {
        i_router = router;
    }

    /**
     * @notice Handle received CCIP message
     * @param message The received CCIP message
     */
    function ccipReceive(Client.Any2EVMMessage calldata message) external onlyRouter {
        _ccipReceive(message);
    }

    /**
     * @notice Internal function to handle received CCIP message
     * @param message The received CCIP message
     */
    function _ccipReceive(Client.Any2EVMMessage memory message) internal virtual;

    /**
     * @notice Get the router address
     * @return The router address
     */
    function getRouter() public view returns (address) {
        return i_router;
    }
}