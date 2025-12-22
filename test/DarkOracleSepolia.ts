import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { expect } from "chai";
import { ethers, fhevm, deployments } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { DarkOracle } from "../types";

type Signers = {
  alice: HardhatEthersSigner;
};

describe("DarkOracleSepolia", function () {
  let signers: Signers;
  let contract: DarkOracle;
  let contractAddress: string;
  let step: number;
  let steps: number;

  function progress(message: string) {
    console.log(`${++step}/${steps} ${message}`);
  }

  before(async function () {
    if (fhevm.isMock) {
      console.warn("This hardhat test suite can only run on Sepolia Testnet");
      this.skip();
    }

    try {
      const deployment = await deployments.get("DarkOracle");
      contractAddress = deployment.address;
      contract = await ethers.getContractAt("DarkOracle", deployment.address);
    } catch (e) {
      (e as Error).message += ". Call 'npx hardhat deploy --network sepolia'";
      throw e;
    }

    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { alice: ethSigners[0] };
  });

  beforeEach(async () => {
    step = 0;
    steps = 0;
  });

  it("creates, votes and finalizes a prediction", async function () {
    steps = 8;
    this.timeout(4 * 40000);

    progress("Encrypting choice 0...");
    await fhevm.initializeCLIApi();
    const options = ["One", "Two"];
    const createTx = await contract.connect(signers.alice).createPrediction("Sepolia run", options);
    await createTx.wait();
    const predictionId = await contract.predictionCount();

    progress("Preparing encrypted vote...");
    const encryptedVote = await fhevm
      .createEncryptedInput(contractAddress, signers.alice.address)
      .add32(0)
      .encrypt();

    progress("Submitting vote...");
    const voteTx = await contract
      .connect(signers.alice)
      .vote(predictionId, encryptedVote.handles[0], encryptedVote.inputProof);
    await voteTx.wait();

    progress("Finalizing prediction...");
    const finalizeTx = await contract.connect(signers.alice).finalizePrediction(predictionId);
    await finalizeTx.wait();

    progress("Fetching encrypted counts...");
    const encryptedCounts = await contract.getEncryptedCounts(predictionId);
    expect(encryptedCounts.length).to.eq(options.length);

    progress("Public decrypting counts...");
    const first = await fhevm.publicDecryptEuint(FhevmType.euint32, encryptedCounts[0]);
    const second = await fhevm.publicDecryptEuint(FhevmType.euint32, encryptedCounts[1]);
    progress(`Counts => [${first.toString()}, ${second.toString()}]`);

    expect(first).to.eq(1n);
    expect(second).to.eq(0n);
  });
});
