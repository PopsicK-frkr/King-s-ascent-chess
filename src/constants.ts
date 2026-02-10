export const BOARD_SIZE = 8;

export type PieceType = 'pawn' | 'rook' | 'knight' | 'bishop' | 'queen' | 'king';
export type PieceColor = 'white' | 'black';
export type Level = 1 | 2;

// Difficulty Levels (V3.5)
export type Difficulty = 'insecure' | 'buddy' | 'optimus' | 'knowitall';
export type Language = 'en' | 'it';

export interface Position {
  row: number;
  col: number;
}

export interface Piece {
  id: string;
  type: PieceType;
  color: PieceColor;
  level: Level;
  position: Position;
  hasMoved: boolean;
  captures: number; // For Evolution logic (Capture L2/Throne)
  
  // L2 Specifics
  justEvolved?: boolean; // For visual effects
}

export interface Square {
  position: Position;
  piece: Piece | null;
  pressure: { white: number; black: number }; // Pressure score per square
  control: PieceColor | 'contested' | 'none'; // Who controls this square (3P cap rule)
}

export type GameState = 'playing' | 'white-wins' | 'black-wins' | 'draw';
export type GameMode = 'pvp' | 'pve' | 'eve';
export type PlayerRole = 'white' | 'black' | 'spectator';
export type WinReason = 'regicide' | 'ascension' | 'stalemate' | 'resignation' | null;

export interface Game {
  board: Square[][];
  currentPlayer: PieceColor;
  selectedPiece: Piece | null;
  validMoves: Position[]; // Valid moves for the selected piece
  gameState: GameState;
  winReason: WinReason;
  moveHistory: Move[];
  
  // Throne Mechanics (V3.5)
  thronePoints: { white: number; black: number }; // 0 to 4
  
  // Special Abilities (One-time use)
  queenMotivationUsed: { white: boolean; black: boolean };
  kingInvestitureUsed: { white: boolean; black: boolean };
  
  // Evolution Tracking
  l2SlotsUsed: { white: number; black: number }; // Max 3
  
  // Turn State for Special Abilities
  isMotivationActive: boolean; // True if Queen's Motivation is active this turn
  motivationPieceId?: string; // ID of the piece swapped by Queen (only one allowed to move)
  
  // Meta
  mode: GameMode;
  playerRole: PlayerRole;
  isBoardFlipped: boolean;
  isThinking: boolean;
  lastMove: { from: Position; to: Position } | null;
  difficulty: Difficulty;
  language: Language;
  aiCommentary: string;
  
  // Tracking for Evolution Conditions
  pieceThroneTurns: Record<string, number>; // How many consecutive turns a piece has been in Throne
}

export interface Move {
  piece: Piece;
  from: Position;
  to: Position;
  captured?: Piece;
  isPromotion?: boolean; // Pawn to Queen (Standard)
  isEvolution?: boolean; // L1 to L2
  isSwap?: boolean; // Queen's Motivation
  isInvestiture?: boolean; // King's Investiture
}

export const THRONE_SQUARES: Position[] = [
  { row: 3, col: 3 }, // d4
  { row: 3, col: 4 }, // e4
  { row: 4, col: 3 }, // d5
  { row: 4, col: 4 }, // e5
];

export const MAX_THRONE_POINTS = 4;
export const MAX_L2_SLOTS = 3;
export const PRESSURE_CAP = 3;

// Initial Board Setup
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
