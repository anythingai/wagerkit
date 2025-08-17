// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title HedgeExecutor
 * @notice Hedge execution contract for Chain B
 * @dev Handles hedge operations triggered by cross-chain messages from Chain A
 */
contract HedgeExecutor is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice Counter for generating unique hedge references
    uint256 private _hedgeCounter;

    /// @notice Mapping of hedge references to hedge details
    mapping(bytes32 => HedgeDetails) public hedges;

    /// @notice Mapping of authorized callers (LayerZero OApp, etc.)
    mapping(address => bool) public authorizedCallers;

    /// @notice Struct to store hedge details
    struct HedgeDetails {
        bytes32 ref;
        bytes plan;
        address executor;
        uint256 timestamp;
        bool executed;
        bool success;
    }

    /// @notice Emitted when a hedge is executed
    /// @param ref The unique hedge reference
    /// @param plan The hedge execution plan data
    /// @param executor The address that executed the hedge
    /// @param success Whether the hedge execution was successful
    event HedgePlaced(
        bytes32 indexed ref,
        bytes plan,
        address indexed executor,
        bool success
    );

    /// @notice Emitted when a hedge execution is attempted
    /// @param ref The hedge reference
    /// @param executor The executor address
    /// @param gasUsed The gas used in execution
    event HedgeExecutionAttempted(
        bytes32 indexed ref,
        address indexed executor,
        uint256 gasUsed
    );

    /// @notice Error thrown when caller is not authorized
    error UnauthorizedCaller();

    /// @notice Error thrown when hedge plan is empty
    error EmptyHedgePlan();

    /// @notice Error thrown when hedge reference already exists
    error HedgeAlreadyExists();

    /// @notice Error thrown when hedge reference does not exist
    error HedgeNotFound();

    /// @notice Error thrown when hedge was already executed
    error HedgeAlreadyExecuted();

    /// @notice Error thrown when hedge execution fails
    error HedgeExecutionFailed();

    constructor(address initialOwner) Ownable(initialOwner) {
        // Owner is automatically authorized
        authorizedCallers[initialOwner] = true;
    }

    /**
     * @notice Add an authorized caller
     * @param caller The address to authorize
     */
    function addAuthorizedCaller(address caller) external onlyOwner {
        authorizedCallers[caller] = true;
    }

    /**
     * @notice Remove an authorized caller
     * @param caller The address to remove authorization from
     */
    function removeAuthorizedCaller(address caller) external onlyOwner {
        authorizedCallers[caller] = false;
    }

    /**
     * @notice Execute a hedge operation
     * @param plan The hedge execution plan (encoded strategy data)
     * @return ref The unique hedge reference
     */
    function executeHedge(bytes calldata plan) external nonReentrant returns (bytes32 ref) {
        if (!authorizedCallers[msg.sender]) revert UnauthorizedCaller();
        if (plan.length == 0) revert EmptyHedgePlan();

        uint256 gasStart = gasleft();

        // Generate unique hedge reference
        unchecked {
            _hedgeCounter++;
        }
        ref = keccak256(abi.encodePacked(
            plan,
            msg.sender,
            _hedgeCounter,
            block.timestamp,
            blockhash(block.number - 1)
        ));

        // Check if hedge already exists (should not happen with good random generation)
        if (hedges[ref].executor != address(0)) revert HedgeAlreadyExists();

        // Execute the hedge strategy
        bool success = _executeHedgeStrategyCalldata(plan);

        // Store hedge details
        hedges[ref] = HedgeDetails({
            ref: ref,
            plan: plan,
            executor: msg.sender,
            timestamp: block.timestamp,
            executed: true,
            success: success
        });

        uint256 gasUsed = gasStart - gasleft();
        
        emit HedgeExecutionAttempted(ref, msg.sender, gasUsed);
        emit HedgePlaced(ref, plan, msg.sender, success);

        return ref;
    }

    /**
     * @notice Internal function to execute hedge strategy from calldata
     * @param plan The hedge plan to execute
     * @return success Whether the execution was successful
     */
    function _executeHedgeStrategyCalldata(bytes calldata plan) internal view returns (bool success) {
        // For MVP, we'll decode basic hedge parameters and simulate execution
        // In production, this would integrate with DEXs, lending protocols, etc.
        
        try this._simulateHedgeExecutionCalldata(plan) {
            return true;
        } catch {
            return false;
        }
    }

    /**
     * @notice Internal function to execute hedge strategy from memory
     * @param plan The hedge plan to execute
     * @return success Whether the execution was successful
     */
    function _executeHedgeStrategy(bytes memory plan) internal view returns (bool success) {
        // For MVP, we'll decode basic hedge parameters and simulate execution
        // In production, this would integrate with DEXs, lending protocols, etc.
        
        try this._simulateHedgeExecution(plan) {
            return true;
        } catch {
            return false;
        }
    }

    /**
     * @notice External function to simulate hedge execution from calldata (for testing/MVP)
     * @param plan The hedge plan data
     */
    function _simulateHedgeExecutionCalldata(bytes calldata plan) external pure {
        // Decode the hedge plan
        (
            string memory strategy,
            uint256 amount,
            ,
            
        ) = abi.decode(plan, (string, uint256, address, bytes));

        // Simulate different hedge strategies
        if (keccak256(abi.encodePacked(strategy)) == keccak256(abi.encodePacked("LONG_ETH"))) {
            // Simulate long ETH position
            require(amount > 0, "Invalid amount for LONG_ETH");
        } else if (keccak256(abi.encodePacked(strategy)) == keccak256(abi.encodePacked("SHORT_BTC"))) {
            // Simulate short BTC position
            require(amount > 0, "Invalid amount for SHORT_BTC");
        } else if (keccak256(abi.encodePacked(strategy)) == keccak256(abi.encodePacked("LP_PROVIDE"))) {
            // Simulate liquidity provision
            require(amount > 0, "Invalid amount for LP_PROVIDE");
        } else {
            // Default simulation - just check basic validity
            require(amount > 0, "Invalid hedge amount");
        }

        // Simulate gas consumption and execution time
        // This would be replaced with actual DEX interactions in production
    }

    /**
     * @notice External function to simulate hedge execution from memory (for testing/MVP)
     * @param plan The hedge plan data
     */
    function _simulateHedgeExecution(bytes memory plan) external pure {
        // Decode the hedge plan
        (
            string memory strategy,
            uint256 amount,
            ,
            
        ) = abi.decode(plan, (string, uint256, address, bytes));

        // Simulate different hedge strategies
        if (keccak256(abi.encodePacked(strategy)) == keccak256(abi.encodePacked("LONG_ETH"))) {
            // Simulate long ETH position
            require(amount > 0, "Invalid amount for LONG_ETH");
        } else if (keccak256(abi.encodePacked(strategy)) == keccak256(abi.encodePacked("SHORT_BTC"))) {
            // Simulate short BTC position
            require(amount > 0, "Invalid amount for SHORT_BTC");
        } else if (keccak256(abi.encodePacked(strategy)) == keccak256(abi.encodePacked("LP_PROVIDE"))) {
            // Simulate liquidity provision
            require(amount > 0, "Invalid amount for LP_PROVIDE");
        } else {
            // Default simulation - just check basic validity
            require(amount > 0, "Invalid hedge amount");
        }

        // Simulate gas consumption and execution time
        // This would be replaced with actual DEX interactions in production
    }

    /**
     * @notice Retry a failed hedge execution
     * @param ref The hedge reference to retry
     * @return success Whether the retry was successful
     */
    function retryHedgeExecution(bytes32 ref) external nonReentrant returns (bool success) {
        if (!authorizedCallers[msg.sender] && msg.sender != owner()) revert UnauthorizedCaller();
        
        HedgeDetails storage hedge = hedges[ref];
        if (hedge.executor == address(0)) revert HedgeNotFound();
        if (hedge.success) revert HedgeAlreadyExecuted();

        // Retry hedge execution
        bytes memory planMemory = hedge.plan;
        success = _executeHedgeStrategy(planMemory);
        hedge.success = success;

        emit HedgePlaced(ref, hedge.plan, msg.sender, success);

        return success;
    }

    /**
     * @notice Get hedge details
     * @param ref The hedge reference
     * @return details The hedge details
     */
    function getHedgeDetails(bytes32 ref) external view returns (HedgeDetails memory details) {
        return hedges[ref];
    }

    /**
     * @notice Get the current hedge counter
     * @return The current hedge counter value
     */
    function getHedgeCounter() external view returns (uint256) {
        return _hedgeCounter;
    }

    /**
     * @notice Check if an address is authorized to call hedge functions
     * @param caller The address to check
     * @return Whether the address is authorized
     */
    function isAuthorizedCaller(address caller) external view returns (bool) {
        return authorizedCallers[caller];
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