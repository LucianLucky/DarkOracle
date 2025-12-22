import { FhevmType } from "@fhevm/hardhat-plugin";
import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";

task("task:address", "Prints the DarkOracle address").setAction(async function (_taskArguments: TaskArguments, hre) {
  const { deployments } = hre;

  const oracle = await deployments.get("DarkOracle");

  console.log("DarkOracle address is " + oracle.address);
});

task("task:create-prediction", "Create a new encrypted prediction (comma separated options)")
  .addParam("title", "Prediction title")
  .addParam("options", "Comma separated list of options (2-4 items)")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;
    const options = String(taskArguments.options)
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);

    if (options.length < 2 || options.length > 4) {
      throw new Error("Provide between 2 and 4 options");
    }

    const oracleDeployment = await deployments.get("DarkOracle");
    const [signer] = await ethers.getSigners();
    const contract = await ethers.getContractAt("DarkOracle", oracleDeployment.address, signer);

    const tx = await contract.createPrediction(taskArguments.title, options);
    console.log(`Creating prediction "${taskArguments.title}"... tx:${tx.hash}`);
    await tx.wait();

    const predictionId = await contract.predictionCount();
    console.log(`Created prediction #${predictionId.toString()}`);
  });

task("task:list-predictions", "List all predictions with status").setAction(async function (
  _taskArguments: TaskArguments,
  hre,
) {
  const { ethers, deployments } = hre;
  const oracleDeployment = await deployments.get("DarkOracle");
  const contract = await ethers.getContractAt("DarkOracle", oracleDeployment.address);

  const total = await contract.predictionCount();
  console.log(`Predictions: ${total.toString()}`);

  for (let i = 1; i <= Number(total); i++) {
    const details = await contract.getPrediction(i);
    console.log(
      `#${i} | ${details[0]} | options=${details[1].length} | finalized=${details[2]} | created=${new Date(
        Number(details[3]) * 1000,
      ).toISOString()}`,
    );
    details[1].forEach((opt: string, idx: number) => {
      console.log(`   [${idx}] ${opt}`);
    });
  }
});

task("task:vote", "Cast an encrypted vote")
  .addParam("id", "Prediction id")
  .addParam("choice", "Zero-based option index")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;
    await fhevm.initializeCLIApi();

    const predictionId = BigInt(taskArguments.id);

    const choice = parseInt(taskArguments.choice);
    if (!Number.isInteger(choice)) {
      throw new Error("choice must be an integer");
    }

    const oracleDeployment = await deployments.get("DarkOracle");
    const [signer] = await ethers.getSigners();
    const contract = await ethers.getContractAt("DarkOracle", oracleDeployment.address, signer);

    const encryptedChoice = await fhevm
      .createEncryptedInput(oracleDeployment.address, signer.address)
      .add32(choice)
      .encrypt();

    const tx = await contract.vote(predictionId, encryptedChoice.handles[0], encryptedChoice.inputProof);
    console.log(`Submitted vote... tx:${tx.hash}`);
    await tx.wait();
    console.log("Vote confirmed");
  });

task("task:finalize", "Finalize a prediction for public decryption")
  .addParam("id", "Prediction id")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments } = hre;

    const predictionId = BigInt(taskArguments.id);
    const oracleDeployment = await deployments.get("DarkOracle");
    const [signer] = await ethers.getSigners();
    const contract = await ethers.getContractAt("DarkOracle", oracleDeployment.address, signer);

    const tx = await contract.finalizePrediction(predictionId);
    console.log(`Finalizing... tx:${tx.hash}`);
    await tx.wait();
    console.log("Prediction finalized");
  });

task("task:decrypt-counts", "User decrypt counts for a prediction (requires ACL access)")
  .addParam("id", "Prediction id")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;
    await fhevm.initializeCLIApi();
    const predictionId = BigInt(taskArguments.id);
    const oracleDeployment = await deployments.get("DarkOracle");
    const [signer] = await ethers.getSigners();
    const contract = await ethers.getContractAt("DarkOracle", oracleDeployment.address, signer);

    const encryptedCounts = await contract.getEncryptedCounts(predictionId);
    for (let i = 0; i < encryptedCounts.length; i++) {
      const clearCount = await fhevm.userDecryptEuint(
        FhevmType.euint32,
        encryptedCounts[i],
        oracleDeployment.address,
        signer,
      );
      console.log(`Option[${i}] count: ${clearCount.toString()}`);
    }
  });

task("task:public-counts", "Publicly decrypt counts after finalization")
  .addParam("id", "Prediction id")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;
    await fhevm.initializeCLIApi();
    const predictionId = BigInt(taskArguments.id);

    const oracleDeployment = await deployments.get("DarkOracle");
    const contract = await ethers.getContractAt("DarkOracle", oracleDeployment.address);

    const encryptedCounts = await contract.getEncryptedCounts(predictionId);
    for (let i = 0; i < encryptedCounts.length; i++) {
      const clearCount = await fhevm.publicDecryptEuint(FhevmType.euint32, encryptedCounts[i]);
      console.log(`Public count [${i}]: ${clearCount.toString()}`);
    }
  });
