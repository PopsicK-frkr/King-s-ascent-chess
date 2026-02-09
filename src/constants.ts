export const BOARD_SIZE = 8;

export type PieceType = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';
export type PieceColor = 'white' | 'black';
export type Level = 1 | 2;

export interface Position {
  row: number;
  col: number;
  isL2Ability?: boolean;
  l2AbilityType?: 'rook-diagonal' | 'knight-orthogonal' | 'king-double' | 'war-cry';
  isPawnL2Move?: boolean;
  isWarCrySwap?: boolean;
  fromPieceId?: string;
  toPieceId?: string;
}

export interface Piece {
  id: string;
  type: PieceType;
  color: PieceColor;
  level: Level;
  position: Position;
  hasMoved: boolean;
  captures: number;
  kingL2AbilityUsed?: boolean;
  throneControlTurns?: number;
  hasSwappedThisTurn?: boolean;  // Traccia se ha fatto uno swap War Cry in questo turno
  hasMovedThisTurn?: boolean;     // Traccia se ha fatto un movimento in questo turno
  rookL2DiagonalUsedThisTurn?: boolean;  // Torre L2 può muovere diagonale 1 volta/turno
}

export interface Square {
  position: Position;
  piece: Piece | null;
}

export type GameState = 'playing' | 'white-wins' | 'black-wins' | 'draw';
export type GameMode = 'pvp' | 'pve' | 'eve';
export type PlayerRole = 'white' | 'black' | 'spectator';
export type Difficulty = 'insecure' | 'buddy' | 'optimus' | 'knowitall';
export type Language = 'en' | 'it';

export interface Game {
  board: Square[][];
  currentPlayer: PieceColor;
  selectedPiece: Piece | null;
  validMoves: Position[];
  gameState: GameState;
  moveHistory: Move[];
  warCryUsed: { white: boolean; black: boolean };
  warCryActive: boolean;         // true durante il turno War Cry
  warCryTurn?: PieceColor;       // colore che ha attivato War Cry in questo turno
  swappedPieceId?: string;       // ID del pezzo che ha fatto swap War Cry (solo lui può muovere)
  throneControlledSquares: { white: number; black: number };
  throneConsecutiveTurns: { white: number; black: number };
  throneCounters: { white: number; black: number };
  pieceThroneTurns: Record<string, number>;
  pieceThroneThreats: Record<string, number>;  // Traccia quanti turni consecutivi ogni pezzo minaccia >=2 caselle Trono
  mode: GameMode;
  playerRole: PlayerRole;
  isBoardFlipped: boolean;
  isThinking: boolean;
  lastMove: { from: Position; to: Position } | null;
  difficulty: Difficulty;
  language: Language;
  aiCommentary: string;
}

export interface Move {
  piece: Piece;
  from: Position;
  to: Position;
  captured?: Piece;
  promotion?: boolean;
}

export const THRONE_SQUARES: Position[] = [
  { row: 3, col: 3 },
  { row: 3, col: 4 },
  { row: 4, col: 3 },
  { row: 4, col: 4 },
];

export const INITIAL_BOARD: (Piece | null)[][] = [
  [
    { id: 'br1', type: 'rook', color: 'black', level: 1, position: { row: 0, col: 0 }, hasMoved: false, captures: 0 },
    { id: 'bn1', type: 'knight', color: 'black', level: 1, position: { row: 0, col: 1 }, hasMoved: false, captures: 0 },
    { id: 'bb1', type: 'bishop', color: 'black', level: 1, position: { row: 0, col: 2 }, hasMoved: false, captures: 0 },
    { id: 'bq1', type: 'queen', color: 'black', level: 1, position: { row: 0, col: 3 }, hasMoved: false, captures: 0 },
    { id: 'bk1', type: 'king', color: 'black', level: 1, position: { row: 0, col: 4 }, hasMoved: false, captures: 0 },
    { id: 'bb2', type: 'bishop', color: 'black', level: 1, position: { row: 0, col: 5 }, hasMoved: false, captures: 0 },
    { id: 'bn2', type: 'knight', color: 'black', level: 1, position: { row: 0, col: 6 }, hasMoved: false, captures: 0 },
    { id: 'br2', type: 'rook', color: 'black', level: 1, position: { row: 0, col: 7 }, hasMoved: false, captures: 0 },
  ],
  Array(8).fill(null).map((_, i) => ({ id: `bp${i+1}`, type: 'pawn', color: 'black', level: 1, position: { row: 1, col: i }, hasMoved: false, captures: 0 })),
  Array(8).fill(null),
  Array(8).fill(null),
  Array(8).fill(null),
  Array(8).fill(null),
  Array(8).fill(null).map((_, i) => ({ id: `wp${i+1}`, type: 'pawn', color: 'white', level: 1, position: { row: 6, col: i }, hasMoved: false, captures: 0 })),
  [
    { id: 'wr1', type: 'rook', color: 'white', level: 1, position: { row: 7, col: 0 }, hasMoved: false, captures: 0 },
    { id: 'wn1', type: 'knight', color: 'white', level: 1, position: { row: 7, col: 1 }, hasMoved: false, captures: 0 },
    { id: 'wb1', type: 'bishop', color: 'white', level: 1, position: { row: 7, col: 2 }, hasMoved: false, captures: 0 },
    { id: 'wq1', type: 'queen', color: 'white', level: 1, position: { row: 7, col: 3 }, hasMoved: false, captures: 0 },
    { id: 'wk1', type: 'king', color: 'white', level: 1, position: { row: 7, col: 4 }, hasMoved: false, captures: 0 },
    { id: 'wb2', type: 'bishop', color: 'white', level: 1, position: { row: 7, col: 5 }, hasMoved: false, captures: 0 },
    { id: 'wn2', type: 'knight', color: 'white', level: 1, position: { row: 7, col: 6 }, hasMoved: false, captures: 0 },
    { id: 'wr2', type: 'rook', color: 'white', level: 1, position: { row: 7, col: 7 }, hasMoved: false, captures: 0 },
  ],
];

export const PIECE_SYMBOLS: Record<PieceType, string> = {
  pawn: '♟',
  rook: '♜',
  knight: '♞',
  bishop: '♝',
  queen: '♛',
  king: '♚',
};
