import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { DarkOracle, DarkOracle__factory } from "../types";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("DarkOracle")) as DarkOracle__factory;
  const contract = (await factory.deploy()) as DarkOracle;
  const contractAddress = await contract.getAddress();

  return { contract, contractAddress };
}

describe("DarkOracle", function () {
  let signers: Signers;
  let contract: DarkOracle;
  let contractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2] };
  });

  beforeEach(async function () {
    if (!fhevm.isMock) {
      console.warn("This hardhat test suite cannot run on Sepolia Testnet");
      this.skip();
    }

    ({ contract, contractAddress } = await deployFixture());
  });

  it("creates predictions with encrypted zero counts", async function () {
    const options = ["Alpha", "Beta"];
    await contract.connect(signers.deployer).createPrediction("Test prediction", options);

    const summary = await contract.getPrediction(1);
    expect(summary[0]).to.eq("Test prediction");
    expect(summary[1]).to.deep.eq(options);
    expect(summary[2]).to.eq(false);

    const encryptedCounts = await contract.getEncryptedCounts(1);
    expect(encryptedCounts.length).to.eq(options.length);

    const clearCount = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      encryptedCounts[0],
      contractAddress,
      signers.deployer,
    );

    expect(clearCount).to.eq(0n);
  });

  it("accepts encrypted votes and prevents double voting", async function () {
    const options = ["Alpha", "Beta", "Gamma"];
    await contract.connect(signers.deployer).createPrediction("Round one", options);

    const encryptedChoice = await fhevm
      .createEncryptedInput(contractAddress, signers.alice.address)
      .add32(1)
      .encrypt();

    await expect(
      contract.connect(signers.alice).vote(1, encryptedChoice.handles[0], encryptedChoice.inputProof),
    ).to.not.be.reverted;

    await expect(
      contract.connect(signers.alice).vote(1, encryptedChoice.handles[0], encryptedChoice.inputProof),
    ).to.be.revertedWith("Already voted");

    const encryptedCounts = await contract.getEncryptedCounts(1);
    const firstOption = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      encryptedCounts[0],
      contractAddress,
      signers.alice,
    );
    const secondOption = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      encryptedCounts[1],
      contractAddress,
      signers.alice,
    );

    expect(firstOption).to.eq(0n);
    expect(secondOption).to.eq(1n);
  });

  it("finalizes predictions and exposes public decryption", async function () {
    await contract.connect(signers.deployer).createPrediction("Final", ["One", "Two"]);

    const encryptedVoteOne = await fhevm.createEncryptedInput(contractAddress, signers.alice.address).add32(0).encrypt();
    const encryptedVoteTwo = await fhevm.createEncryptedInput(contractAddress, signers.bob.address).add32(1).encrypt();

    await contract.connect(signers.alice).vote(1, encryptedVoteOne.handles[0], encryptedVoteOne.inputProof);
    await contract.connect(signers.bob).vote(1, encryptedVoteTwo.handles[0], encryptedVoteTwo.inputProof);

    await contract.connect(signers.bob).finalizePrediction(1);

    const encryptedCounts = await contract.getEncryptedCounts(1);
    const firstOption = await fhevm.publicDecryptEuint(FhevmType.euint32, encryptedCounts[0]);
    const secondOption = await fhevm.publicDecryptEuint(FhevmType.euint32, encryptedCounts[1]);

    expect(firstOption).to.eq(1n);
    expect(secondOption).to.eq(1n);
  });
});
