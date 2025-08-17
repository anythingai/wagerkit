// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title BetExecutor
 * @notice Primary betting contract for Chain A
 * @dev Handles bet placement and emits deterministic events for agent service integration
 */
contract BetExecutor is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    /// @notice Counter for generating unique bet references
    uint256 private _betCounter;

    /// @notice Mapping of bet references to bet details
    mapping(bytes32 => BetDetails) public bets;

    /// @notice Struct to store bet details
    struct BetDetails {
        address user;
        address asset;
        uint256 amount;
        bytes data;
        uint256 timestamp;
        bool active;
    }

    /// @notice Emitted when a bet is placed
    /// @param user The address of the user placing the bet
    /// @param asset The address of the asset used for betting
    /// @param amount The amount of the bet
    /// @param data Additional bet data (encoded market info, odds, etc.)
    /// @param ref The unique reference for the bet
    event BetPlaced(
        address indexed user,
        address indexed asset,
        uint256 amount,
        bytes data,
        bytes32 indexed ref
    );

    /// @notice Emitted when a bet is cancelled
    /// @param ref The unique reference for the cancelled bet
    /// @param user The address of the user who cancelled the bet
    event BetCancelled(bytes32 indexed ref, address indexed user);

    /// @notice Error thrown when bet amount is zero
    error InvalidBetAmount();

    /// @notice Error thrown when asset address is zero
    error InvalidAssetAddress();

    /// @notice Error thrown when bet reference does not exist
    error BetNotFound();

    /// @notice Error thrown when bet is not active
    error BetNotActive();

    /// @notice Error thrown when caller is not the bet owner
    error NotBetOwner();

    /// @notice Error thrown when insufficient allowance
    error InsufficientAllowance();

    /// @notice Error thrown when transfer fails
    error TransferFailed();

    constructor(address initialOwner) Ownable(initialOwner) {}

    /**
     * @notice Place a new bet
     * @param asset The address of the ERC20 token used for betting
     * @param amount The amount to bet (in token's smallest unit)
     * @param data Encoded bet data containing market info, odds, etc.
     * @return ref The unique reference for the placed bet
     */
    function placeBet(
        address asset,
        uint256 amount,
        bytes calldata data
    ) external nonReentrant returns (bytes32 ref) {
        if (amount == 0) revert InvalidBetAmount();
        if (asset == address(0)) revert InvalidAssetAddress();

        IERC20 token = IERC20(asset);
        
        // Check allowance
        if (token.allowance(msg.sender, address(this)) < amount) {
            revert InsufficientAllowance();
        }

        // Transfer tokens from user to contract
        token.safeTransferFrom(msg.sender, address(this), amount);

        // Generate unique bet reference
        unchecked {
            _betCounter++;
        }
        ref = keccak256(abi.encodePacked(
            msg.sender,
            asset,
            amount,
            data,
            _betCounter,
            block.timestamp
        ));

        // Store bet details
        bets[ref] = BetDetails({
            user: msg.sender,
            asset: asset,
            amount: amount,
            data: data,
            timestamp: block.timestamp,
            active: true
        });

        emit BetPlaced(msg.sender, asset, amount, data, ref);

        return ref;
    }

    /**
     * @notice Cancel an active bet (emergency function)
     * @param ref The bet reference to cancel
     */
    function cancelBet(bytes32 ref) external nonReentrant {
        BetDetails storage bet = bets[ref];
        
        if (bet.user == address(0)) revert BetNotFound();
        if (!bet.active) revert BetNotActive();
        if (bet.user != msg.sender && msg.sender != owner()) revert NotBetOwner();

        // Mark bet as inactive
        bet.active = false;

        // Return funds to user
        IERC20(bet.asset).safeTransfer(bet.user, bet.amount);

        emit BetCancelled(ref, bet.user);
    }

    /**
     * @notice Get bet details
     * @param ref The bet reference
     * @return user The user who placed the bet
     * @return asset The asset used for betting
     * @return amount The bet amount
     * @return data The bet data
     * @return timestamp When the bet was placed
     * @return active Whether the bet is still active
     */
    function getBetDetails(bytes32 ref) external view returns (
        address user,
        address asset,
        uint256 amount,
        bytes memory data,
        uint256 timestamp,
        bool active
    ) {
        BetDetails memory bet = bets[ref];
        return (bet.user, bet.asset, bet.amount, bet.data, bet.timestamp, bet.active);
    }

    /**
     * @notice Get the current bet counter
     * @return The current bet counter value
     */
    function getBetCounter() external view returns (uint256) {
        return _betCounter;
    }

    /**
     * @notice Emergency withdrawal function (owner only)
     * @param asset The asset to withdraw
     * @param amount The amount to withdraw
     * @param to The address to send the funds to
     */
    function emergencyWithdraw(
        address asset,
        uint256 amount,
        address to
    ) external onlyOwner {
        IERC20(asset).safeTransfer(to, amount);
    }
}