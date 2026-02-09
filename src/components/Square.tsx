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
  l2AbilityType?: string;
  isSelected: boolean;
  isThrone: boolean;
  throneClass?: string;
  lastMovePosition?: 'from' | 'to' | null;
  isWarCryActive?: boolean;
  onClick: () => void;
  lightColor?: string;
  darkColor?: string;
  selectedColor?: string;
  selectedBorder?: string;
  throneGlow?: string;
  throneBorder?: string;
}

function Square({ 
  position: _position, 
  piece, 
  isLight, 
  isValidMove, 
  isL2Move, 
  isPawnL2Move, 
  isSwapWithAlly, 
  l2AbilityType, 
  isSelected, 
  isThrone, 
  throneClass, 
  lastMovePosition, 
  isWarCryActive, 
  onClick,
  lightColor = '#f0d9b5',
  darkColor = '#b58863',
  selectedColor = '#7b61ff',
  selectedBorder = '#5a3fd6',
  throneGlow = 'rgba(255, 215, 0, 0.4)',
  throneBorder = '#ffd700'
}: SquareProps) {
  const backgroundColor = isLight ? lightColor : darkColor;
  
  const className = [
    'square',
    isLight ? 'light' : 'dark',
    isValidMove && !isSwapWithAlly ? 'valid-move' : '',
    isSelected ? 'selected' : '',
    isThrone ? `throne ${throneClass || ''}` : '',
    lastMovePosition === 'from' ? 'last-move-from' : '',
    lastMovePosition === 'to' ? 'last-move-to' : '',
  ].join(' ');
  
  const isKnightL2Orthogonal = l2AbilityType === 'knight-orthogonal';
  
  const squareStyle: React.CSSProperties = {
    backgroundColor,
    ...(isSelected && {
      backgroundColor: selectedColor,
      boxShadow: `inset 0 0 0 3px ${selectedBorder}`,
    }),
    ...(isThrone && {
      boxShadow: `inset 0 0 0 4px ${throneBorder}, inset 0 0 20px ${throneGlow}`,
    }),
  };

  return (
    <div className={className} onClick={onClick} style={squareStyle}>
      {piece && <Piece piece={piece} isWarCryActive={isWarCryActive} />}
      {/* Per swap con alleato: SOLO indicatore swap turchese 🔄 */}
      {isSwapWithAlly && (
        <div className="move-indicator war-cry-swap" />
      )}
      {/* Per movimento normale: indicatore verde su casella vuota */}
      {isValidMove && !isSwapWithAlly && !piece && (
        <div className={`move-indicator ${isL2Move ? 'l2-ability' : ''} ${isPawnL2Move ? 'pawn-l2-move' : ''} ${isKnightL2Orthogonal ? 'knight-l2-extra' : ''}`} />
      )}
      {/* Per cattura nemica: indicatore rosso (ESCLUDI swap!) */}
      {isValidMove && !isSwapWithAlly && piece && (
        <div className={`move-indicator ${isL2Move ? 'l2-ability' : ''} ${isPawnL2Move ? 'pawn-l2-move' : ''} ${isKnightL2Orthogonal ? 'knight-l2-extra' : ''}`} />
      )}
    </div>
  );
}

export default Square;
