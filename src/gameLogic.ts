import type { Piece, PieceColor, Position, Square, Game } from './constants';
import { BOARD_SIZE, THRONE_SQUARES } from './constants';

export { BOARD_SIZE };

export function isValidPosition(pos: Position): boolean {
  return pos.row >= 0 && pos.row < BOARD_SIZE && pos.col >= 0 && pos.col < BOARD_SIZE;
}

export function isSamePosition(a: Position, b: Position): boolean {
  return a.row === b.row && a.col === b.col;
}

export function getPieceAt(board: Square[][], pos: Position): Piece | null {
  if (!isValidPosition(pos)) return null;
  return board[pos.row][pos.col].piece;
}

export function isEmpty(board: Square[][], pos: Position): boolean {
  return getPieceAt(board, pos) === null;
}

export function isEnemy(board: Square[][], pos: Position, color: PieceColor): boolean {
  const piece = getPieceAt(board, pos);
  return piece !== null && piece.color !== color;
}

export function isAlly(board: Square[][], pos: Position, color: PieceColor): boolean {
  const piece = getPieceAt(board, pos);
  return piece !== null && piece.color === color;
}

export function isThroneSquare(pos: Position): boolean {
  return THRONE_SQUARES.some(throne => isSamePosition(throne, pos));
}

export function getValidMoves(piece: Piece, board: Square[][], game: Game): Position[] {
  const moves: Position[] = [];
  
  switch (piece.type) {
    case 'pawn':
      moves.push(...getPawnMoves(piece, board));
      break;
    case 'rook':
      moves.push(...getRookMoves(piece, board));
      break;
    case 'knight':
      moves.push(...getKnightMoves(piece, board, game));
      break;
    case 'bishop':
      moves.push(...getBishopMoves(piece, board));
      break;
    case 'queen':
      moves.push(...getQueenMoves(piece, board, game));
      break;
    case 'king':
      moves.push(...getKingMoves(piece, board));
      break;
  }
  
  return moves.filter(pos => isValidPosition(pos));
}

function getPawnMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const direction = piece.color === 'white' ? -1 : 1;
  
  if (piece.level === 1) {
    const forward = { row: piece.position.row + direction, col: piece.position.col };
    if (isEmpty(board, forward)) {
      moves.push(forward);
      if (!piece.hasMoved) {
        const doubleForward = { row: piece.position.row + 2 * direction, col: piece.position.col };
        if (isEmpty(board, doubleForward)) {
          moves.push(doubleForward);
        }
      }
    }
    
    const captures = [
      { row: piece.position.row + direction, col: piece.position.col - 1 },
      { row: piece.position.row + direction, col: piece.position.col + 1 },
    ];
    captures.forEach(pos => {
      if (isEnemy(board, pos, piece.color)) {
        moves.push(pos);
      }
    });
  } else {
    const allDirections = [
      { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
      { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
    ];
    allDirections.forEach(dir => {
      const pos = { row: piece.position.row + dir.row, col: piece.position.col + dir.col };
      if (isValidPosition(pos) && (isEmpty(board, pos) || isEnemy(board, pos, piece.color))) {
        moves.push(pos);
      }
    });
  }
  
  return moves;
}

function getRookMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const directions = [
    { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
  ];
  
  directions.forEach(dir => {
    for (let i = 1; i < BOARD_SIZE; i++) {
      const pos = { row: piece.position.row + dir.row * i, col: piece.position.col + dir.col * i };
      if (!isValidPosition(pos)) break;
      
      const pieceAt = getPieceAt(board, pos);
      if (pieceAt === null) {
        moves.push(pos);
      } else {
        if (pieceAt.color !== piece.color) {
          if (!(pieceAt.type === 'rook' && pieceAt.level >= 2 && piece.level === 1)) {
            moves.push(pos);
          }
        }
        break;
      }
    }
  });
  
  if (piece.level >= 2) {
    const diagonals = [
      { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
    ];
    diagonals.forEach(dir => {
      const pos = { row: piece.position.row + dir.row, col: piece.position.col + dir.col };
      if (isValidPosition(pos) && (isEmpty(board, pos) || isEnemy(board, pos, piece.color))) {
        const pieceAt = getPieceAt(board, pos);
        if (!(pieceAt?.type === 'rook' && pieceAt.level >= 2 && piece.level === 1)) {
          moves.push(pos);
        }
      }
    });
  }
  
  return moves;
}

function getKnightMoves(piece: Piece, board: Square[][], _game: Game): Position[] {
  const moves: Position[] = [];
  const knightMoves = [
    { row: -2, col: -1 }, { row: -2, col: 1 }, { row: -1, col: -2 }, { row: -1, col: 2 },
    { row: 1, col: -2 }, { row: 1, col: 2 }, { row: 2, col: -1 }, { row: 2, col: 1 },
  ];
  
  knightMoves.forEach(move => {
    const pos = { row: piece.position.row + move.row, col: piece.position.col + move.col };
    if (isValidPosition(pos) && (isEmpty(board, pos) || isEnemy(board, pos, piece.color))) {
      moves.push(pos);
    }
    
    if (piece.level >= 2) {
      const slideDirections = [
        { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
      ];
      slideDirections.forEach(dir => {
        const slidePos = { row: pos.row + dir.row, col: pos.col + dir.col };
        if (isValidPosition(slidePos) && isEmpty(board, slidePos)) {
          moves.push(slidePos);
        }
      });
    }
  });
  
  return moves;
}

function getBishopMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const directions = [
    { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
  ];
  
  directions.forEach(dir => {
    let jumped = false;
    for (let i = 1; i < BOARD_SIZE; i++) {
      const pos = { row: piece.position.row + dir.row * i, col: piece.position.col + dir.col * i };
      if (!isValidPosition(pos)) break;
      
      const pieceAt = getPieceAt(board, pos);
      if (pieceAt === null) {
        moves.push(pos);
      } else {
        if (piece.level >= 3 && isAlly(board, pos, piece.color) && !jumped) {
          jumped = true;
          continue;
        }
        if (pieceAt.color !== piece.color) {
          moves.push(pos);
        }
        break;
      }
    }
  });
  
  if (piece.level >= 2) {
    const straight = [
      { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
    ];
    straight.forEach(dir => {
      const pos = { row: piece.position.row + dir.row, col: piece.position.col + dir.col };
      if (isValidPosition(pos) && (isEmpty(board, pos) || isEnemy(board, pos, piece.color))) {
        moves.push(pos);
      }
    });
  }
  
  return moves;
}

function getQueenMoves(piece: Piece, board: Square[][], _game: Game): Position[] {
  const moves: Position[] = [];
  const directions = [
    { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
    { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
  ];
  
  directions.forEach(dir => {
    for (let i = 1; i < BOARD_SIZE; i++) {
      const pos = { row: piece.position.row + dir.row * i, col: piece.position.col + dir.col * i };
      if (!isValidPosition(pos)) break;
      
      const pieceAt = getPieceAt(board, pos);
      if (pieceAt === null) {
        moves.push(pos);
      } else {
        if (pieceAt.color !== piece.color) {
          moves.push(pos);
        }
        break;
      }
    }
  });
  
  if (piece.level >= 2) {
    const adjacent = [
      { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
      { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
    ];
    adjacent.forEach(dir => {
      const pos = { row: piece.position.row + dir.row, col: piece.position.col + dir.col };
      if (isValidPosition(pos) && isAlly(board, pos, piece.color)) {
        moves.push(pos);
      }
    });
  }
  
  return moves;
}

function getKingMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const directions = [
    { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
    { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
  ];
  
  directions.forEach(dir => {
    for (let i = 1; i <= 2; i++) {
      const pos = { row: piece.position.row + dir.row * i, col: piece.position.col + dir.col * i };
      if (!isValidPosition(pos)) break;
      
      const pieceAt = getPieceAt(board, pos);
      if (pieceAt === null || pieceAt.color !== piece.color) {
        moves.push(pos);
        if (pieceAt !== null) break;
      } else {
        break;
      }
    }
  });
  
  return moves;
}

export function makeMove(game: Game, from: Position, to: Position): Game {
  const newGame = JSON.parse(JSON.stringify(game)) as Game;
  const piece = getPieceAt(newGame.board, from);
  if (!piece) return game;
  
  const captured = getPieceAt(newGame.board, to);
  
  newGame.board[from.row][from.col].piece = null;
  piece.position = to;
  piece.hasMoved = true;
  
  if (captured) {
    piece.captures++;
    if (piece.captures === 1) {
      piece.level = 2;
    } else if (piece.captures >= 2 && piece.type !== 'queen') {
      piece.level = 3;
    }
    
    if (captured.type === 'king') {
      newGame.gameState = piece.color === 'white' ? 'white-wins' : 'black-wins';
    }
  }
  
  newGame.board[to.row][to.col].piece = piece;
  
  if (piece.type === 'queen' && piece.level >= 2 && isAlly(newGame.board, to, piece.color)) {
    const ally = getPieceAt(newGame.board, to);
    if (ally && ally.id !== piece.id) {
      newGame.board[from.row][from.col].piece = ally;
      ally.position = from;
    }
  }
  
  // Gestione scambio Regina (livello 2+)
  if (piece.type === 'queen' && piece.level >= 2 && isAlly(newGame.board, to, piece.color)) {
    const ally = getPieceAt(newGame.board, to);
    if (ally && ally.id !== piece.id) {
      newGame.board[from.row][from.col].piece = ally;
      ally.position = from;
    }
  }
  
  // Gestione conquista del trono
  if (piece.type === 'king') {
    if (isThroneSquare(to)) {
      // Re nel trono
      newGame.throneControl[piece.color] = true;
    } else {
      // Re esce dal trono - resetta contatore
      newGame.throneControl[piece.color] = false;
      newGame.throneTurns[piece.color] = 0;
    }
  }
  
  // Salva la mossa
  newGame.lastMove = { from, to };
  
  // Cambia turno
  newGame.currentPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
  
  // Resetta warCryActive per il giocatore che ha appena giocato
  const previousPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
  newGame.warCryActive[previousPlayer] = false;
  
  // Dopo il cambio turno, gestisci contatore turni trono
  if (newGame.throneControl[previousPlayer]) {
    // Il giocatore precedente aveva il re nel trono
    // Verifica se il re è ancora vivo e nel trono
    const kingInThrone = newGame.board.flat().find(s => 
      s.piece?.type === 'king' && 
      s.piece.color === previousPlayer &&
      isThroneSquare(s.piece.position)
    )?.piece;
    
    if (kingInThrone) {
      // Re sopravvissuto un altro turno nel trono
      newGame.throneTurns[previousPlayer] += 1;
      
      // Vittoria dopo 2 turni consecutivi nel trono
      if (newGame.throneTurns[previousPlayer] >= 3) {
        newGame.gameState = previousPlayer === 'white' ? 'white-wins' : 'black-wins';
      }
    } else {
      // Re catturato o uscito, resetta tutto
      newGame.throneControl[previousPlayer] = false;
      newGame.throneTurns[previousPlayer] = 0;
    }
  }
  
  newGame.moveHistory.push({
    piece,
    from,
    to,
    captured: captured || undefined,
  });
  
  newGame.selectedPiece = null;
  newGame.validMoves = [];
  
  return newGame;
}

export function useWarCry(game: Game): Game {
  const newGame = JSON.parse(JSON.stringify(game)) as Game;
  const king = newGame.board.flat().find(s => s.piece?.type === 'king' && s.piece.color === newGame.currentPlayer)?.piece;
  
  if (!king || newGame.warCryUsed[newGame.currentPlayer]) return game;
  
  newGame.warCryUsed[newGame.currentPlayer] = true;
  newGame.warCryActive[newGame.currentPlayer] = true;
  
  return newGame;
}

export function flipPosition(pos: Position, isFlipped: boolean): Position {
  if (!isFlipped) return pos;
  return {
    row: 7 - pos.row,
    col: pos.col,
  };
}

export function unflipPosition(pos: Position, isFlipped: boolean): Position {
  if (!isFlipped) return pos;
  return {
    row: 7 - pos.row,
    col: pos.col,
  };
}

export function initializeGame(): Game {
  const board: Square[][] = [];
  for (let row = 0; row < BOARD_SIZE; row++) {
    board[row] = [];
    for (let col = 0; col < BOARD_SIZE; col++) {
      board[row][col] = {
        position: { row, col },
        piece: null,
      };
    }
  }
  
  const pieces: Piece[] = [
    { id: 'br1', type: 'rook', color: 'black', level: 1, position: { row: 0, col: 0 }, hasMoved: false, captures: 0 },
    { id: 'bn1', type: 'knight', color: 'black', level: 1, position: { row: 0, col: 1 }, hasMoved: false, captures: 0 },
    { id: 'bb1', type: 'bishop', color: 'black', level: 1, position: { row: 0, col: 2 }, hasMoved: false, captures: 0 },
    { id: 'bq1', type: 'queen', color: 'black', level: 1, position: { row: 0, col: 3 }, hasMoved: false, captures: 0 },
    { id: 'bk1', type: 'king', color: 'black', level: 1, position: { row: 0, col: 4 }, hasMoved: false, captures: 0 },
    { id: 'bb2', type: 'bishop', color: 'black', level: 1, position: { row: 0, col: 5 }, hasMoved: false, captures: 0 },
    { id: 'bn2', type: 'knight', color: 'black', level: 1, position: { row: 0, col: 6 }, hasMoved: false, captures: 0 },
    { id: 'br2', type: 'rook', color: 'black', level: 1, position: { row: 0, col: 7 }, hasMoved: false, captures: 0 },
    ...Array(8).fill(null).map((_, i) => ({ id: `bp${i+1}`, type: 'pawn' as const, color: 'black' as const, level: 1 as const, position: { row: 1, col: i }, hasMoved: false, captures: 0 })),
    ...Array(8).fill(null).map((_, i) => ({ id: `wp${i+1}`, type: 'pawn' as const, color: 'white' as const, level: 1 as const, position: { row: 6, col: i }, hasMoved: false, captures: 0 })),
    { id: 'wr1', type: 'rook', color: 'white', level: 1, position: { row: 7, col: 0 }, hasMoved: false, captures: 0 },
    { id: 'wn1', type: 'knight', color: 'white', level: 1, position: { row: 7, col: 1 }, hasMoved: false, captures: 0 },
    { id: 'wb1', type: 'bishop', color: 'white', level: 1, position: { row: 7, col: 2 }, hasMoved: false, captures: 0 },
    { id: 'wq1', type: 'queen', color: 'white', level: 1, position: { row: 7, col: 3 }, hasMoved: false, captures: 0 },
    { id: 'wk1', type: 'king', color: 'white', level: 1, position: { row: 7, col: 4 }, hasMoved: false, captures: 0 },
    { id: 'wb2', type: 'bishop', color: 'white', level: 1, position: { row: 7, col: 5 }, hasMoved: false, captures: 0 },
    { id: 'wn2', type: 'knight', color: 'white', level: 1, position: { row: 7, col: 6 }, hasMoved: false, captures: 0 },
    { id: 'wr2', type: 'rook', color: 'white', level: 1, position: { row: 7, col: 7 }, hasMoved: false, captures: 0 },
  ];
  
  pieces.forEach(piece => {
    board[piece.position.row][piece.position.col].piece = piece;
  });
  
  return {
    board,
    currentPlayer: 'white',
    selectedPiece: null,
    validMoves: [],
    gameState: 'playing',
    moveHistory: [],
    warCryUsed: { white: false, black: false },
    warCryActive: { white: false, black: false },
    throneControl: { white: false, black: false },
    throneTurns: { white: 0, black: 0 },
    mode: 'pvp' as const,
    playerRole: 'white' as const,
    isBoardFlipped: false,
    isThinking: false,
    lastMove: null,
    difficulty: 'insecure' as const,
    language: 'en' as const,
    aiCommentary: '',
  };
}
