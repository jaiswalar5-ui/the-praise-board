import hre from "hardhat";
import fs from "fs";

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  const PraiseBoard = await hre.ethers.getContractFactory("PraiseBoard");
  const praiseBoard = await PraiseBoard.deploy();

  await praiseBoard.waitForDeployment();
  const address = await praiseBoard.getAddress();
  
  console.log("PraiseBoard deployed to:", address);

  const deploymentInfo = {
    network: hre.network.name,
    chainId: hre.network.config.chainId || (await hre.ethers.provider.getNetwork()).chainId.toString(),
    contractAddress: address,
  };
  
  fs.mkdirSync("deployments", { recursive: true });
  fs.writeFileSync("deployments/sepolia.json", JSON.stringify(deploymentInfo, null, 2));
  console.log("Deployment info written to deployments/sepolia.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
