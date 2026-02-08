import type { Piece as PieceType, Position } from '../constants';
import Piece from './Piece';
import './Square.css';

interface SquareProps {
  position: Position;
  piece: PieceType | null;
  isLight: boolean;
  isValidMove: boolean;
  isL2Move?: boolean;
  isPawnL2Move?: boolean;
  isWarCrySwap?: boolean;
  isSwapWithAlly?: boolean;
  isSelected: boolean;
  isThrone: boolean;
  throneClass?: string;
  lastMovePosition?: 'from' | 'to' | null;
  isWarCryActive?: boolean;
  onClick: () => void;
}

function Square({ position: _position, piece, isLight, isValidMove, isL2Move, isPawnL2Move, isSwapWithAlly, isSelected, isThrone, throneClass, lastMovePosition, isWarCryActive, onClick }: SquareProps) {
  const className = [
    'square',
    isLight ? 'light' : 'dark',
    isValidMove && !isSwapWithAlly ? 'valid-move' : '',  // NON applicare valid-move durante swap
    isSelected ? 'selected' : '',
    isThrone ? `throne ${throneClass || ''}` : '',
    lastMovePosition === 'from' ? 'last-move-from' : '',
    lastMovePosition === 'to' ? 'last-move-to' : '',
  ].join(' ');

  return (
    <div className={className} onClick={onClick}>
      {piece && <Piece piece={piece} isWarCryActive={isWarCryActive} />}
      {/* Per swap con alleato: SOLO indicatore swap turchese 🔄 */}
      {isSwapWithAlly && (
        <div className="move-indicator war-cry-swap" />
      )}
      {/* Per movimento normale: indicatore verde su casella vuota */}
      {isValidMove && !isSwapWithAlly && !piece && (
        <div className={`move-indicator ${isL2Move ? 'l2-ability' : ''} ${isPawnL2Move ? 'pawn-l2-move' : ''}`} />
      )}
      {/* Per cattura nemica: indicatore rosso (ESCLUDI swap!) */}
      {isValidMove && !isSwapWithAlly && piece && (
        <div className={`move-indicator ${isL2Move ? 'l2-ability' : ''} ${isPawnL2Move ? 'pawn-l2-move' : ''}`} />
      )}
    </div>
  );
}

export default Square;
