import { ethers } from "hardhat";
import { config } from "dotenv";

config();

async function main() {
  console.log("🚀 Starting Chain A (Sepolia) deployment...");
  
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);
  console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());

  // LayerZero Endpoint on Sepolia
  const LAYERZERO_ENDPOINT = process.env.LAYERZERO_ENDPOINT_SEPOLIA || "0x6EDCE65403992e310A62460808c4b910D972f10f";
  
  // Chainlink CCIP Router on Sepolia
  const CCIP_ROUTER = process.env.CCIP_ROUTER_SEPOLIA || "0x0BF3dE8c5D3e8A2B34D2BEeB17ABfCeBaf363A59";

  console.log("\n📄 Deploying Chain A contracts...");

  // 1. Deploy BetExecutor
  console.log("Deploying BetExecutor...");
  const BetExecutorFactory = await ethers.getContractFactory("BetExecutor");
  const betExecutor = await BetExecutorFactory.deploy(deployer.address);
  await betExecutor.waitForDeployment();
  const betExecutorAddress = await betExecutor.getAddress();
  console.log("✅ BetExecutor deployed to:", betExecutorAddress);

  // 2. Deploy OAppA (LayerZero)
  console.log("Deploying OAppA...");
  const OAppAFactory = await ethers.getContractFactory("OAppA");
  const oAppA = await OAppAFactory.deploy(LAYERZERO_ENDPOINT, deployer.address);
  await oAppA.waitForDeployment();
  const oAppAAddress = await oAppA.getAddress();
  console.log("✅ OAppA deployed to:", oAppAAddress);

  // 3. Deploy PayoutManager (CCIP)
  console.log("Deploying PayoutManager...");
  const PayoutManagerFactory = await ethers.getContractFactory("PayoutManager");
  const payoutManager = await PayoutManagerFactory.deploy(CCIP_ROUTER, deployer.address);
  await payoutManager.waitForDeployment();
  const payoutManagerAddress = await payoutManager.getAddress();
  console.log("✅ PayoutManager deployed to:", payoutManagerAddress);

  // 4. Deploy MockERC20 for testing
  console.log("Deploying MockERC20 (for testing)...");
  const MockERC20Factory = await ethers.getContractFactory("MockERC20");
  const mockToken = await MockERC20Factory.deploy();
  await mockToken.waitForDeployment();
  const mockTokenAddress = await mockToken.getAddress();
  console.log("✅ MockERC20 deployed to:", mockTokenAddress);

  console.log("\n🔧 Configuring contracts...");

  // Set destination chain selector for Base Sepolia (Chain B)
  const BASE_SEPOLIA_EID = 40245; // LayerZero endpoint ID for Base Sepolia
  await oAppA.setDstEid(BASE_SEPOLIA_EID);
  console.log("✅ OAppA destination EID set to:", BASE_SEPOLIA_EID);

  console.log("\n📋 Deployment Summary:");
  console.log("=====================================");
  console.log("Chain: Sepolia (Chain A)");
  console.log("Deployer:", deployer.address);
  console.log("BetExecutor:", betExecutorAddress);
  console.log("OAppA:", oAppAAddress);
  console.log("PayoutManager:", payoutManagerAddress);
  console.log("MockERC20:", mockTokenAddress);
  console.log("LayerZero Endpoint:", LAYERZERO_ENDPOINT);
  console.log("CCIP Router:", CCIP_ROUTER);

  console.log("\n💾 Save these addresses to your .env file:");
  console.log(`BET_EXECUTOR_ADDRESS_A=${betExecutorAddress}`);
  console.log(`OAPP_A_ADDRESS=${oAppAAddress}`);
  console.log(`PAYOUT_MANAGER_ADDRESS_A=${payoutManagerAddress}`);
  console.log(`MOCK_TOKEN_ADDRESS_A=${mockTokenAddress}`);

  console.log("\n✨ Chain A deployment completed successfully!");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});