import type { Piece as PieceType } from '../constants';
import { PIECE_SYMBOLS } from '../constants';
import './Piece.css';

interface PieceProps {
  piece: PieceType;
  isWarCryActive?: boolean;
}

function Piece({ piece, isWarCryActive }: PieceProps) {
  const levelNames: Record<number, string> = {
    1: 'Recluta',
    2: 'Veterano',
    3: 'Eroe',
  };

  return (
    <div className={`piece ${piece.color} level-${piece.level} ${isWarCryActive ? 'war-cry-active' : ''}`}>
      <span className="symbol">{PIECE_SYMBOLS[piece.type]}</span>
      <span className="level-badge" title={levelNames[piece.level]}>
        {piece.level}
      </span>
      {piece.captures > 0 && (
        <span className="captures">{piece.captures}</span>
      )}
      {isWarCryActive && <div className="war-cry-glow" />}
    </div>
  );
}

export default Piece;
