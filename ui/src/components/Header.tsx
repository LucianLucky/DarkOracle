import { ConnectButton } from '@rainbow-me/rainbowkit';
import '../styles/Header.css';

type HeaderProps = {
  contractAddress?: string;
  onAddressChange?: (next: string) => void;
};

export function Header({ contractAddress, onAddressChange }: HeaderProps) {
  return (
    <header className="header">
      <div className="header__brand">
        <div className="logo">
          <span>DO</span>
        </div>
        <div>
          <p className="eyebrow">Dark Oracle</p>
          <h1 className="headline">Encrypted predictions for Sepolia</h1>
        </div>
      </div>
      <div className="header__controls">
        {onAddressChange ? (
          <div className="address-input">
            <label htmlFor="contract">Contract</label>
            <input
              id="contract"
              value={contractAddress ?? ''}
              onChange={e => onAddressChange(e.target.value)}
              placeholder="0x..."
            />
          </div>
        ) : null}
        <ConnectButton />
      </div>
    </header>
  );
}
