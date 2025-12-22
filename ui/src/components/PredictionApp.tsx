import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAccount, usePublicClient } from 'wagmi';
import { Contract } from 'ethers';
import { Header } from './Header';
import { PredictionCard } from './PredictionCard';
import { useEthersSigner } from '../hooks/useEthersSigner';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { CONTRACT_ABI, CONTRACT_ADDRESS } from '../config/contracts';
import type { Prediction } from '../types';
import '../styles/AppLayout.css';
import '../styles/Form.css';

type ActionState = 'idle' | 'vote' | 'finalize' | 'decrypt';

export function PredictionApp() {
  const { address } = useAccount();
  const signerPromise = useEthersSigner();
  const publicClient = usePublicClient();
  const { instance, isLoading: zamaLoading, error: zamaError } = useZamaInstance();

  const [contractAddress, setContractAddress] = useState<string>(CONTRACT_ADDRESS);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyMap, setBusyMap] = useState<Record<string, ActionState>>({});
  const [title, setTitle] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);

  const isContractReady = useMemo(
    () => contractAddress.startsWith('0x') && contractAddress.length === 42,
    [contractAddress],
  );

  const setBusyState = (id: bigint, state: ActionState) => {
    setBusyMap(prev => ({ ...prev, [id.toString()]: state }));
  };

  const loadPredictions = useCallback(async () => {
    if (!publicClient || !isContractReady) return;

    setIsFetching(true);
    try {
      const total = (await publicClient.readContract({
        address: contractAddress as `0x${string}`,
        abi: CONTRACT_ABI,
        functionName: 'predictionCount',
      })) as bigint;

      const items: Prediction[] = [];
      for (let i = 1; i <= Number(total); i++) {
        const id = BigInt(i);
        const [titleResult, optionsResult, finalized, createdAt] = (await publicClient.readContract({
          address: contractAddress as `0x${string}`,
          abi: CONTRACT_ABI,
          functionName: 'getPrediction',
          args: [id],
        })) as [string, string[], boolean, bigint];

        const encryptedCounts = (await publicClient.readContract({
          address: contractAddress as `0x${string}`,
          abi: CONTRACT_ABI,
          functionName: 'getEncryptedCounts',
          args: [id],
        })) as string[];

        items.push({
          id,
          title: titleResult,
          options: optionsResult,
          finalized,
          createdAt: Number(createdAt),
          encryptedCounts,
        });
      }
      setPredictions(items);
    } catch (error) {
      console.error('Failed to fetch predictions', error);
    } finally {
      setIsFetching(false);
    }
  }, [publicClient, contractAddress, isContractReady]);

  useEffect(() => {
    loadPredictions();
  }, [loadPredictions]);

  const handleCreatePrediction = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!signerPromise || !address || !isContractReady) return;

    const trimmedOptions = options.map(opt => opt.trim()).filter(Boolean);
    if (trimmedOptions.length < 2 || trimmedOptions.length > 4) {
      alert('Please provide between 2 and 4 options.');
      return;
    }
    if (!title.trim()) {
      alert('Prediction title is required');
      return;
    }

    setCreating(true);
    try {
      const signer = await signerPromise;
      if (!signer) throw new Error('Signer unavailable');
      const contract = new Contract(contractAddress, CONTRACT_ABI, signer);

      const tx = await contract.createPrediction(title.trim(), trimmedOptions);
      await tx.wait();
      setTitle('');
      setOptions(['', '']);
      await loadPredictions();
    } catch (error) {
      console.error('Failed to create prediction', error);
    } finally {
      setCreating(false);
    }
  };

  const handleVote = async (predictionId: bigint, optionIndex: number) => {
    if (!instance || !signerPromise || !address || !isContractReady) return;

    setBusyState(predictionId, 'vote');
    try {
      const signer = await signerPromise;
      if (!signer) throw new Error('Signer unavailable');

      const encryptedChoice = await instance
        .createEncryptedInput(contractAddress, address)
        .add32(optionIndex)
        .encrypt();

      const contract = new Contract(contractAddress, CONTRACT_ABI, signer);
      const tx = await contract.vote(predictionId, encryptedChoice.handles[0], encryptedChoice.inputProof);
      await tx.wait();
      await loadPredictions();
    } catch (error) {
      console.error('Failed to submit encrypted vote', error);
    } finally {
      setBusyState(predictionId, 'idle');
    }
  };

  const handleFinalize = async (predictionId: bigint) => {
    if (!signerPromise || !isContractReady) return;

    setBusyState(predictionId, 'finalize');
    try {
      const signer = await signerPromise;
      if (!signer) throw new Error('Signer unavailable');
      const contract = new Contract(contractAddress, CONTRACT_ABI, signer);
      const tx = await contract.finalizePrediction(predictionId);
      await tx.wait();
      await loadPredictions();
    } catch (error) {
      console.error('Failed to finalize prediction', error);
    } finally {
      setBusyState(predictionId, 'idle');
    }
  };

  const handleDecrypt = async (predictionId: bigint) => {
    if (!instance || !isContractReady) return;

    setBusyState(predictionId, 'decrypt');
    try {
      const target = predictions.find(prediction => prediction.id === predictionId);
      if (!target) return;

      const handles = target.encryptedCounts;
      const response = await instance.publicDecrypt(handles);
      const counts = handles.map(handle => {
        const value = response.clearValues[handle as `0x${string}`];
        return Number(value ?? 0);
      });

      setPredictions(prev =>
        prev.map(item => (item.id === predictionId ? { ...item, decryptedCounts: counts } : item)),
      );
    } catch (error) {
      console.error('Failed to decrypt counts', error);
    } finally {
      setBusyState(predictionId, 'idle');
    }
  };

  const handleOptionChange = (index: number, value: string) => {
    setOptions(prev => prev.map((opt, idx) => (idx === index ? value : opt)));
  };

  const addOption = () => {
    if (options.length >= 4) return;
    setOptions(prev => [...prev, '']);
  };

  const removeOption = (index: number) => {
    if (options.length <= 2) return;
    setOptions(prev => prev.filter((_, idx) => idx !== index));
  };

  const predictionsContent = () => {
    if (!isContractReady) {
      return <p className="note">Set a deployed contract address to start.</p>;
    }
    if (isFetching) {
      return <p className="note">Loading predictions...</p>;
    }
    if (!predictions.length) {
      return <p className="note">No predictions yet. Be the first to create one.</p>;
    }
    return predictions.map(prediction => (
      <PredictionCard
        key={prediction.id.toString()}
        prediction={prediction}
        canTransact={Boolean(address)}
        zamaReady={!zamaLoading && !zamaError}
        busyState={busyMap[prediction.id.toString()] ?? 'idle'}
        onVote={handleVote}
        onFinalize={handleFinalize}
        onDecrypt={handleDecrypt}
      />
    ));
  };

  return (
    <div className="app-surface">
      <Header contractAddress={contractAddress} onAddressChange={setContractAddress} />

      <section className="hero">
        <div>
          <p className="eyebrow">Encrypted prediction market</p>
          <h2>Make calls in private. Reveal them when you are ready.</h2>
          <p className="lead">
            Votes stay shielded with Zama FHE. Create predictions with 2-4 options, cast encrypted choices,
            and flip results to public when the market closes.
          </p>
          {zamaError ? <p className="error">Encryption setup failed: {zamaError}</p> : null}
        </div>
        <div className="stat-block">
          <div>
            <p className="stat-label">Connected wallet</p>
            <p className="stat-value">{address ?? 'No wallet'}</p>
          </div>
          <div>
            <p className="stat-label">Contract</p>
            <p className="stat-value">{isContractReady ? contractAddress : 'Not configured'}</p>
          </div>
          <div>
            <p className="stat-label">Predictions</p>
            <p className="stat-value">{predictions.length}</p>
          </div>
        </div>
      </section>

      <div className="grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Create</p>
              <h3>Launch a prediction</h3>
            </div>
            <span className="badge badge--accent">Private by default</span>
          </div>
          <form className="form" onSubmit={handleCreatePrediction}>
            <label className="form-label">
              Title
              <input
                className="input"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Who wins the next testnet race?"
              />
            </label>
            <div className="form-grid">
              {options.map((option, idx) => (
                <div key={idx} className="input-row">
                  <input
                    className="input"
                    value={option}
                    onChange={e => handleOptionChange(idx, e.target.value)}
                    placeholder={`Option ${idx + 1}`}
                  />
                  {options.length > 2 ? (
                    <button type="button" className="icon-button" onClick={() => removeOption(idx)}>
                      ✕
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="form-actions">
              <button type="button" className="ghost-button" onClick={addOption} disabled={options.length >= 4}>
                + Add option
              </button>
              <button
                type="submit"
                className="primary-button"
                disabled={creating || !address || !isContractReady}
              >
                {creating ? 'Publishing...' : 'Create encrypted prediction'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Live board</p>
              <h3>Predictions</h3>
            </div>
            <button className="ghost-button" onClick={loadPredictions} disabled={isFetching}>
              {isFetching ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
          <div className="predictions-list">{predictionsContent()}</div>
        </section>
      </div>
    </div>
  );
}
