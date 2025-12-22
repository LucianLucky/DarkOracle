export type Prediction = {
  id: bigint;
  title: string;
  options: string[];
  finalized: boolean;
  createdAt: number;
  encryptedCounts: string[];
  decryptedCounts?: number[];
};
