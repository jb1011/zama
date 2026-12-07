export type FactGroups = {
  publicFacts: string[];
  encryptedFacts: string[];
  decryptFacts: string[];
};

export function FactGroups({ publicFacts, encryptedFacts, decryptFacts }: FactGroups) {
  return (
    <div className="facts">
      <h3>Public</h3>
      <ul>
        {publicFacts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      <h3>Encrypted</h3>
      <ul>
        {encryptedFacts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      <h3>Who can decrypt</h3>
      <ul>
        {decryptFacts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </div>
  );
}
