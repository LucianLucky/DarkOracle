// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title DarkOracle
/// @notice Encrypted prediction market where votes remain confidential until finalized.
contract DarkOracle is ZamaEthereumConfig {
    struct Prediction {
        string title;
        string[] options;
        euint32[] encryptedCounts;
        bool finalized;
        uint256 createdAt;
    }

    uint256 public predictionCount;
    mapping(uint256 => Prediction) private predictions;
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    event PredictionCreated(uint256 indexed predictionId, string title, string[] options);
    event VoteRecorded(uint256 indexed predictionId, address indexed voter);
    event PredictionFinalized(uint256 indexed predictionId);

    modifier validPrediction(uint256 predictionId) {
        require(predictionId > 0 && predictionId <= predictionCount, "Prediction does not exist");
        _;
    }

    /// @notice Create a new encrypted prediction with 2-4 options.
    /// @param title The human readable prediction title.
    /// @param options The list of options to vote for (2-4 items).
    /// @return predictionId The id of the created prediction.
    function createPrediction(string calldata title, string[] calldata options) external returns (uint256 predictionId) {
        require(bytes(title).length > 0, "Title required");
        require(options.length >= 2 && options.length <= 4, "Options must be between 2 and 4");

        predictionCount += 1;
        predictionId = predictionCount;
        Prediction storage prediction = predictions[predictionId];

        prediction.title = title;
        prediction.createdAt = block.timestamp;

        for (uint256 i = 0; i < options.length; i++) {
            prediction.options.push(options[i]);
            euint32 initialCount = FHE.asEuint32(0);
            prediction.encryptedCounts.push(initialCount);

            FHE.allowThis(initialCount);
            FHE.allow(initialCount, msg.sender);
        }

        emit PredictionCreated(predictionId, title, options);
    }

    /// @notice Submit an encrypted vote for a prediction.
    /// @param predictionId The prediction to vote on.
    /// @param encryptedChoice The encrypted option index.
    /// @param inputProof Proof for the encrypted input.
    function vote(uint256 predictionId, externalEuint32 encryptedChoice, bytes calldata inputProof)
        external
        validPrediction(predictionId)
    {
        Prediction storage prediction = predictions[predictionId];
        require(!prediction.finalized, "Prediction finalized");
        require(!hasVoted[predictionId][msg.sender], "Already voted");

        euint32 choice = FHE.fromExternal(encryptedChoice, inputProof);
        euint32 one = FHE.asEuint32(1);
        euint32 zero = FHE.asEuint32(0);

        for (uint256 i = 0; i < prediction.encryptedCounts.length; i++) {
            ebool matches = FHE.eq(choice, FHE.asEuint32(uint32(i)));
            euint32 increment = FHE.select(matches, one, zero);
            prediction.encryptedCounts[i] = FHE.add(prediction.encryptedCounts[i], increment);

            FHE.allowThis(prediction.encryptedCounts[i]);
            FHE.allow(prediction.encryptedCounts[i], msg.sender);
        }

        hasVoted[predictionId][msg.sender] = true;
        emit VoteRecorded(predictionId, msg.sender);
    }

    /// @notice Finalize a prediction, making all counts publicly decryptable.
    /// @param predictionId The prediction to finalize.
    function finalizePrediction(uint256 predictionId) external validPrediction(predictionId) {
        Prediction storage prediction = predictions[predictionId];
        require(!prediction.finalized, "Prediction finalized");

        prediction.finalized = true;
        for (uint256 i = 0; i < prediction.encryptedCounts.length; i++) {
            FHE.makePubliclyDecryptable(prediction.encryptedCounts[i]);
        }

        emit PredictionFinalized(predictionId);
    }

    /// @notice Get prediction metadata.
    /// @param predictionId The target prediction id.
    /// @return title The prediction title.
    /// @return optionsCopy The list of options.
    /// @return finalized Whether the prediction is finalized.
    /// @return createdAt The creation timestamp.
    function getPrediction(uint256 predictionId)
        external
        view
        validPrediction(predictionId)
        returns (string memory title, string[] memory optionsCopy, bool finalized, uint256 createdAt)
    {
        Prediction storage prediction = predictions[predictionId];

        optionsCopy = new string[](prediction.options.length);
        for (uint256 i = 0; i < prediction.options.length; i++) {
            optionsCopy[i] = prediction.options[i];
        }

        return (prediction.title, optionsCopy, prediction.finalized, prediction.createdAt);
    }

    /// @notice Get encrypted counts for a prediction.
    /// @param predictionId The target prediction id.
    /// @return counts The encrypted counts for each option.
    function getEncryptedCounts(uint256 predictionId)
        external
        view
        validPrediction(predictionId)
        returns (euint32[] memory counts)
    {
        Prediction storage prediction = predictions[predictionId];
        counts = new euint32[](prediction.encryptedCounts.length);

        for (uint256 i = 0; i < prediction.encryptedCounts.length; i++) {
            counts[i] = prediction.encryptedCounts[i];
        }
    }
}
