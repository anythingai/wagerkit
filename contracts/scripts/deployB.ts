import { ethers } from "hardhat";
import { config } from "dotenv";

config();

async function main() {
  console.log("🚀 Starting Chain B (Base Sepolia) deployment...");
  
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with account:", deployer.address);
  console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());

  // LayerZero Endpoint on Base Sepolia
  const LAYERZERO_ENDPOINT = process.env.LAYERZERO_ENDPOINT_BASE_SEPOLIA || "0x6EDCE65403992e310A62460808c4b910D972f10f";
  
  // Chainlink CCIP Router on Base Sepolia
  const CCIP_ROUTER = process.env.CCIP_ROUTER_BASE_SEPOLIA || "0xD3b06cEbF099CE7DA4AcCf578aaebFDBd6e88a93";

  console.log("\n📄 Deploying Chain B contracts...");

  // 1. Deploy HedgeExecutor
  console.log("Deploying HedgeExecutor...");
  const HedgeExecutorFactory = await ethers.getContractFactory("HedgeExecutor");
  const hedgeExecutor = await HedgeExecutorFactory.deploy(deployer.address);
  await hedgeExecutor.waitForDeployment();
  const hedgeExecutorAddress = await hedgeExecutor.getAddress();
  console.log("✅ HedgeExecutor deployed to:", hedgeExecutorAddress);

  // 2. Deploy OAppB (LayerZero)
  console.log("Deploying OAppB...");
  const OAppBFactory = await ethers.getContractFactory("OAppB");
  const oAppB = await OAppBFactory.deploy(LAYERZERO_ENDPOINT, deployer.address);
  await oAppB.waitForDeployment();
  const oAppBAddress = await oAppB.getAddress();
  console.log("✅ OAppB deployed to:", oAppBAddress);

  // 3. Deploy RecipientVault (CCIP)
  console.log("Deploying RecipientVault...");
  const RecipientVaultFactory = await ethers.getContractFactory("RecipientVault");
  const recipientVault = await RecipientVaultFactory.deploy(CCIP_ROUTER, deployer.address);
  await recipientVault.waitForDeployment();
  const recipientVaultAddress = await recipientVault.getAddress();
  console.log("✅ RecipientVault deployed to:", recipientVaultAddress);

  // 4. Deploy MockERC20 for testing
  console.log("Deploying MockERC20 (for testing)...");
  const MockERC20Factory = await ethers.getContractFactory("MockERC20");
  const mockToken = await MockERC20Factory.deploy();
  await mockToken.waitForDeployment();
  const mockTokenAddress = await mockToken.getAddress();
  console.log("✅ MockERC20 deployed to:", mockTokenAddress);

  console.log("\n🔧 Configuring contracts...");

  // Configure OAppB to authorize HedgeExecutor for hedge execution
  await oAppB.setHedgeExecutor(hedgeExecutorAddress);
  console.log("✅ OAppB hedge executor set to:", hedgeExecutorAddress);

  // Configure HedgeExecutor to authorize OAppB for hedge calls
  await hedgeExecutor.authorize(oAppBAddress);
  console.log("✅ HedgeExecutor authorized OAppB:", oAppBAddress);

  // Set source chain selector for Sepolia (Chain A)
  const SEPOLIA_EID = 40161; // LayerZero endpoint ID for Sepolia
  await oAppB.setSrcEid(SEPOLIA_EID);
  console.log("✅ OAppB source EID set to:", SEPOLIA_EID);

  console.log("\n📋 Deployment Summary:");
  console.log("=====================================");
  console.log("Chain: Base Sepolia (Chain B)");
  console.log("Deployer:", deployer.address);
  console.log("HedgeExecutor:", hedgeExecutorAddress);
  console.log("OAppB:", oAppBAddress);
  console.log("RecipientVault:", recipientVaultAddress);
  console.log("MockERC20:", mockTokenAddress);
  console.log("LayerZero Endpoint:", LAYERZERO_ENDPOINT);
  console.log("CCIP Router:", CCIP_ROUTER);

  console.log("\n💾 Save these addresses to your .env file:");
  console.log(`HEDGE_EXECUTOR_ADDRESS_B=${hedgeExecutorAddress}`);
  console.log(`OAPP_B_ADDRESS=${oAppBAddress}`);
  console.log(`RECIPIENT_VAULT_ADDRESS_B=${recipientVaultAddress}`);
  console.log(`MOCK_TOKEN_ADDRESS_B=${mockTokenAddress}`);

  console.log("\n⚡ Cross-chain configuration needed:");
  console.log("1. Configure Chain A OAppA peer to Chain B OAppB");
  console.log("2. Configure Chain B OAppB peer to Chain A OAppA");
  console.log("3. Fund contracts with LINK tokens for CCIP operations");
  console.log("4. Configure CCIP destination chain selectors");

  console.log("\n✨ Chain B deployment completed successfully!");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});