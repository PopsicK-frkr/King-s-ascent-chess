import { useState, useEffect } from 'react';
import './CoinFlip.css';

interface CoinFlipProps {
  onComplete: (result: 'heads' | 'tails') => void;
}

function CoinFlip({ onComplete }: CoinFlipProps) {
  const [isFlipping, setIsFlipping] = useState(true);
  const [result, setResult] = useState<'heads' | 'tails' | null>(null);
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    // Simula il lancio della moneta
    const flipDuration = 2000; // 2 secondi di animazione
    const finalResult: 'heads' | 'tails' = Math.random() < 0.5 ? 'heads' : 'tails';
    
    const timer = setTimeout(() => {
      setResult(finalResult);
      setIsFlipping(false);
      setShowResult(true);
      
      // Dopo 2 secondi mostrando il risultato, chiama onComplete
      setTimeout(() => {
        onComplete(finalResult);
      }, 2000);
    }, flipDuration);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="coin-flip-overlay">
      <div className="coin-flip-container">
        <h2>Lancio della Moneta</h2>
        <div className={`coin ${isFlipping ? 'flipping' : ''} ${result || ''}`}>
          <div className="coin-face coin-heads">
            <span className="coin-symbol">👑</span>
            <span className="coin-text">TESTA</span>
          </div>
          <div className="coin-face coin-tails">
            <span className="coin-symbol">⚔️</span>
            <span className="coin-text">CROCE</span>
          </div>
        </div>
        {showResult && (
          <div className="coin-result">
            {result === 'heads' ? (
              <>
                <p className="result-text">TESTA!</p>
                <p className="result-desc">Giochi con i Bianchi e inizi per primo</p>
              </>
            ) : (
              <>
                <p className="result-text">CROCE!</p>
                <p className="result-desc">Giochi con i Neri (board specchiata)</p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default CoinFlip;
