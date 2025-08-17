import { expect } from "chai";
import { ethers } from "hardhat";
import { BetExecutor, MockERC20 } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("BetExecutor", function () {
  let betExecutor: BetExecutor;
  let mockToken: MockERC20;
  let owner: SignerWithAddress;
  let user: SignerWithAddress;
  let unauthorized: SignerWithAddress;

  const BET_AMOUNT = "1000000000"; // 1000 USDC (6 decimals) in wei

  beforeEach(async function () {
    [owner, user, unauthorized] = await ethers.getSigners();

    // Deploy BetExecutor
    const BetExecutorFactory = await ethers.getContractFactory("BetExecutor");
    betExecutor = await BetExecutorFactory.deploy(owner.address);

    // Deploy MockERC20
    const MockERC20Factory = await ethers.getContractFactory("MockERC20");
    mockToken = await MockERC20Factory.deploy();

    // Mint tokens to user (multiply by 10 for testing)
    await mockToken.mint(user.address, (BigInt(BET_AMOUNT) * 10n).toString());
  });

  describe("Deployment", function () {
    it("Should set the correct owner", async function () {
      expect(await betExecutor.owner()).to.equal(owner.address);
    });

    it("Should start with bet counter at 0", async function () {
      expect(await betExecutor.getBetCounter()).to.equal(0);
    });
  });

  describe("Place Bet", function () {
    const betData = "0x4554482d5553442c4c4f4e472c31323334353637383930"; // "ETH-USD,LONG,1234567890" in hex

    it("Should place a bet successfully", async function () {
      await mockToken.connect(user).approve(betExecutor.target, BET_AMOUNT);

      const tx = await betExecutor.connect(user).placeBet(
        mockToken.target,
        BET_AMOUNT,
        betData
      );

      // Check event emission
      await expect(tx).to.emit(betExecutor, "BetPlaced");

      // Check token transfer
      expect(await mockToken.balanceOf(betExecutor.target)).to.equal(BET_AMOUNT);
      
      // Check counter increment
      expect(await betExecutor.getBetCounter()).to.equal(1);
    });

    it("Should fail with zero amount", async function () {
      await expect(
        betExecutor.connect(user).placeBet(mockToken.target, 0, betData)
      ).to.be.revertedWithCustomError(betExecutor, "InvalidBetAmount");
    });

    it("Should fail with zero asset address", async function () {
      await expect(
        betExecutor.connect(user).placeBet("0x0000000000000000000000000000000000000000", BET_AMOUNT, betData)
      ).to.be.revertedWithCustomError(betExecutor, "InvalidAssetAddress");
    });

    it("Should fail with insufficient allowance", async function () {
      const insufficientAmount = (BigInt(BET_AMOUNT) - 1n).toString();
      await mockToken.connect(user).approve(betExecutor.target, insufficientAmount);
      
      await expect(
        betExecutor.connect(user).placeBet(mockToken.target, BET_AMOUNT, betData)
      ).to.be.revertedWithCustomError(betExecutor, "InsufficientAllowance");
    });

    it("Should generate unique bet references", async function () {
      const doubleAmount = (BigInt(BET_AMOUNT) * 2n).toString();
      await mockToken.connect(user).approve(betExecutor.target, doubleAmount);

      // Place first bet
      const tx1 = await betExecutor.connect(user).placeBet(
        mockToken.target,
        BET_AMOUNT,
        betData
      );
      
      // Place second bet
      const tx2 = await betExecutor.connect(user).placeBet(
        mockToken.target,
        BET_AMOUNT,
        betData
      );

      // Check counter incremented twice
      expect(await betExecutor.getBetCounter()).to.equal(2);
      
      // Check both transactions emitted events
      await expect(tx1).to.emit(betExecutor, "BetPlaced");
      await expect(tx2).to.emit(betExecutor, "BetPlaced");
    });
  });

  describe("Emergency Withdraw", function () {
    it("Should allow owner to emergency withdraw", async function () {
      // Place a bet first
      const betData = "0x4554482d5553442c4c4f4e472c31323334353637383930";
      await mockToken.connect(user).approve(betExecutor.target, BET_AMOUNT);
      await betExecutor.connect(user).placeBet(mockToken.target, BET_AMOUNT, betData);

      const contractBalance = await mockToken.balanceOf(betExecutor.target);
      const ownerBalanceBefore = await mockToken.balanceOf(owner.address);

      await betExecutor.connect(owner).emergencyWithdraw(
        mockToken.target,
        contractBalance,
        owner.address
      );

      expect(await mockToken.balanceOf(betExecutor.target)).to.equal(0);
      expect(await mockToken.balanceOf(owner.address)).to.equal(
        ownerBalanceBefore + contractBalance
      );
    });

    it("Should fail if not called by owner", async function () {
      await expect(
        betExecutor.connect(user).emergencyWithdraw(
          mockToken.target,
          BET_AMOUNT,
          user.address
        )
      ).to.be.reverted;
    });
  });

  describe("Get Functions", function () {
    it("Should return correct bet counter", async function () {
      expect(await betExecutor.getBetCounter()).to.equal(0);
      
      // Place a bet
      const betData = "0x4554482d5553442c4c4f4e472c31323334353637383930";
      await mockToken.connect(user).approve(betExecutor.target, BET_AMOUNT);
      await betExecutor.connect(user).placeBet(mockToken.target, BET_AMOUNT, betData);
      
      expect(await betExecutor.getBetCounter()).to.equal(1);
    });
  });
});