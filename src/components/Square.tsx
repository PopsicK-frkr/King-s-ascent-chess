import type { Piece as PieceType, Position } from '../constants';
import Piece from './Piece';
import './Square.css';

interface SquareProps {
  position: Position;
  piece: PieceType | null;
  isLight: boolean;
  isValidMove: boolean;
  isSelected: boolean;
  isThrone: boolean;
  throneClass?: string;
  lastMovePosition?: 'from' | 'to' | null;
  isWarCryActive?: boolean;
  onClick: () => void;
}

function Square({ position: _position, piece, isLight, isValidMove, isSelected, isThrone, throneClass, lastMovePosition, isWarCryActive, onClick }: SquareProps) {
  const className = [
    'square',
    isLight ? 'light' : 'dark',
    isValidMove ? 'valid-move' : '',
    isSelected ? 'selected' : '',
    isThrone ? `throne ${throneClass || ''}` : '',
    lastMovePosition === 'from' ? 'last-move-from' : '',
    lastMovePosition === 'to' ? 'last-move-to' : '',
  ].join(' ');

  return (
    <div className={className} onClick={onClick}>
      {piece && <Piece piece={piece} isWarCryActive={isWarCryActive} />}
      {isValidMove && !piece && <div className="move-indicator" />}
    </div>
  );
}

export default Square;
