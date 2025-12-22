import { useMemo, useState } from 'react';
import type { Prediction } from '../types';
import '../styles/PredictionCard.css';

type ActionState = 'idle' | 'vote' | 'finalize' | 'decrypt';

type PredictionCardProps = {
  prediction: Prediction;
  canTransact: boolean;
  zamaReady: boolean;
  busyState?: ActionState;
  onVote: (predictionId: bigint, optionIndex: number) => Promise<void>;
  onFinalize: (predictionId: bigint) => Promise<void>;
  onDecrypt: (predictionId: bigint) => Promise<void>;
};

export function PredictionCard({
  prediction,
  canTransact,
  zamaReady,
  busyState = 'idle',
  onVote,
  onFinalize,
  onDecrypt,
}: PredictionCardProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const statusLabel = useMemo(() => {
    if (prediction.finalized) {
      return 'Finalized';
    }
    return 'Live';
  }, [prediction.finalized]);

  const createdAt = useMemo(() => {
    const date = new Date(prediction.createdAt * 1000);
    return date.toLocaleString();
  }, [prediction.createdAt]);

  const disabledVote = !canTransact || selectedIndex === null || busyState === 'vote' || !zamaReady || prediction.finalized;
  const disableFinalize = !canTransact || busyState === 'finalize' || prediction.finalized;
  const disableDecrypt = !prediction.finalized || busyState === 'decrypt';

  const renderCounts = () => {
    if (!prediction.finalized) {
      return <p className="count note">Encrypted while voting is open</p>;
    }
    if (prediction.decryptedCounts) {
      return (
        <div className="count-row">
          {prediction.options.map((option, idx) => (
            <div key={option} className="count-chip">
              <span className="count-label">{option}</span>
              <span className="count-value">{prediction.decryptedCounts?.[idx] ?? 0}</span>
            </div>
          ))}
        </div>
      );
    }
    return (
      <button className="ghost-button" onClick={() => onDecrypt(prediction.id)} disabled={disableDecrypt}>
        {busyState === 'decrypt' ? 'Decrypting...' : 'Decrypt public results'}
      </button>
    );
  };

  return (
    <div className="prediction-card">
      <div className="prediction-card__header">
        <div>
          <p className="eyebrow">#{prediction.id.toString()} • {statusLabel}</p>
          <h3 className="prediction-title">{prediction.title}</h3>
          <p className="timestamp">Created {createdAt}</p>
        </div>
        {prediction.finalized ? (
          <span className="badge badge--finalized">Public</span>
        ) : (
          <span className="badge badge--live">Encrypted</span>
        )}
      </div>

      <div className="options-grid">
        {prediction.options.map((option, idx) => (
          <button
            key={option + idx}
            className={`option-tile ${selectedIndex === idx ? 'option-tile--selected' : ''}`}
            disabled={prediction.finalized || busyState === 'vote'}
            onClick={() => setSelectedIndex(idx)}
          >
            <span className="option-index">#{idx}</span>
            <span className="option-label">{option}</span>
          </button>
        ))}
      </div>

      <div className="actions-row">
        <button className="primary-button" disabled={disabledVote} onClick={() => selectedIndex !== null && onVote(prediction.id, selectedIndex)}>
          {busyState === 'vote' ? 'Encrypting vote...' : 'Submit encrypted vote'}
        </button>
        <button className="secondary-button" disabled={disableFinalize} onClick={() => onFinalize(prediction.id)}>
          {busyState === 'finalize' ? 'Finalizing...' : 'Finalize & open results'}
        </button>
      </div>

      <div className="results-block">
        <p className="block-title">Results</p>
        {renderCounts()}
      </div>
    </div>
  );
}
