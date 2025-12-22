import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedDarkOracle = await deploy("DarkOracle", {
    from: deployer,
    log: true,
  });

  console.log(`DarkOracle contract: `, deployedDarkOracle.address);
};
export default func;
func.id = "deploy_dark_oracle"; // id required to prevent reexecution
func.tags = ["DarkOracle"];
