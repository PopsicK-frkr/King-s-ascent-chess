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

/**
 * WAR CRY – RIDISPOSIZIONE REALE - getValidMoves
 * 
 * Calcola le mosse valide per un pezzo, considerando War Cry.
 * 
 * Durante War Cry:
 * - Pezzi adiacenti al Re possono fare swap + movimento normale
 * - Re non può muovere
 * - Dopo swap, il pezzo non può catturare
 */
export function getValidMoves(piece: Piece, board: Square[][], game: Game): Position[] {
  const moves: Position[] = [];
  
  // POST-SWAP: Se swappedPieceId è impostato, SOLO quel pezzo può muovere
  if (game.swappedPieceId) {
    if (piece.id !== game.swappedPieceId) {
      console.log('🚫 Post-swap: Only piece', game.swappedPieceId, 'can move. Piece', piece.id, 'blocked.');
      return moves;
    }
    console.log('✅ Post-swap: Piece', piece.id, 'can move (no captures)');
    // Post-swap: mosse normali MA nessuna cattura
    const normalMoves = getMovesForPieceType(piece, board, game);
    const movesWithoutCaptures = normalMoves.filter(move => {
      const targetPiece = getPieceAt(board, move);
      return targetPiece === null; // Solo caselle vuote
    });
    console.log('📍 Post-swap moves (no captures):', movesWithoutCaptures.length);
    return movesWithoutCaptures;
  }
  
  // WAR CRY ATTIVO
  if (game.warCryActive && game.warCryTurn === piece.color) {
    // IL RE NON PUÒ MUOVERE durante War Cry
    if (piece.type === 'king') {
      console.log('🔒 War Cry: King cannot move');
      return moves;
    }
    
    // Trova il Re
    const king = board.flat().find(s => s.piece?.type === 'king' && s.piece.color === piece.color)?.piece;
    if (!king) {
      console.log('❌ War Cry: King not found');
      return moves;
    }
    
    // CONTROLLO SE IL PEZZO È ADIACENTE AL RE
    const rowDiff = Math.abs(piece.position.row - king.position.row);
    const colDiff = Math.abs(piece.position.col - king.position.col);
    const isAdjacentToKing = rowDiff <= 1 && colDiff <= 1 && (rowDiff > 0 || colDiff > 0);
    
    if (!isAdjacentToKing) {
      // Pezzo non adiacente al Re: nessuna mossa disponibile durante War Cry
      console.log('🚫 War Cry: Piece', piece.id, 'is NOT adjacent to King - no moves');
      return moves;
    }
    
    console.log('✅ War Cry: Piece', piece.id, 'is adjacent to King');
    
    // FASE 1: Se non ha ancora fatto swap, può fare swap
    if (!piece.hasSwappedThisTurn) {
      // Trova pezzi alleati entro 1 casella (per swap)
      const nearbyAllies = getNearbyAllies(board, piece);
      nearbyAllies.forEach(ally => {
        if (ally.id !== king.id) {
          // Può scambiare con questo alleato
          moves.push({
            ...ally.position,
            isWarCrySwap: true,
            fromPieceId: piece.id,
            toPieceId: ally.id
          });
        }
      });
      console.log('🔄 War Cry: Piece can swap with', moves.length, 'allies');
    }
    
    // FASE 2: Se ha fatto swap, può fare movimento normale (ma non catturare)
    if (piece.hasSwappedThisTurn && !piece.hasMovedThisTurn) {
      const normalMoves = getMovesForPieceType(piece, board, game);
      // Filtra catture: non può catturare dopo swap
      const movesWithoutCaptures = normalMoves.filter(move => {
        const targetPiece = getPieceAt(board, move);
        return targetPiece === null;
      });
      moves.push(...movesWithoutCaptures);
      console.log('⚔️ War Cry: Piece can move (no captures):', movesWithoutCaptures.length, 'moves');
    }
    
    return moves;
  }
  
  // MOSSE NORMALI (fuori War Cry)
  return getMovesForPieceType(piece, board, game);
}

/**
 * Ottiene le mosse normali per un pezzo basandosi sul tipo
 */
function getMovesForPieceType(piece: Piece, board: Square[][], game?: Game): Position[] {
  const moves: Position[] = [];
  
  switch (piece.type) {
    case 'pawn':
      moves.push(...getPawnMoves(piece, board));
      break;
    case 'rook':
      moves.push(...getRookMoves(piece, board));
      if (piece.level >= 2) {
        moves.push(...getRookL2DiagonalMoves(piece, board));
      }
      break;
    case 'knight':
      const knightMoves = getKnightMoves(piece, board);
      moves.push(...knightMoves);
      if (piece.level >= 2) {
        knightMoves.forEach(lMove => {
          const extraMoves = getKnightL2ExtraMoves(piece, board, lMove);
          moves.push(...extraMoves);
        });
      }
      break;
    case 'bishop':
      moves.push(...getBishopMoves(piece, board));
      break;
    case 'queen':
      moves.push(...getQueenMoves(piece, board));
      break;
    case 'king':
      moves.push(...getKingMoves(piece, board));
      // Re L2: Presenza Regale (2 caselle) - MUTUALMENTE ESCLUSIVO con War Cry
      if (piece.level >= 2 && !piece.kingL2AbilityUsed) {
        // Se War Cry è stato usato, Re L2 non può usare abilità
        const warCryUsed = game?.warCryUsed[piece.color] || false;
        if (!warCryUsed) {
          moves.push(...getKingL2DoubleMove(piece, board));
        }
      }
      break;
  }
  
  return moves.filter(pos => isValidPosition(pos));
}

function getNearbyAllies(board: Square[][], piece: Piece): Piece[] {
  const allies: Piece[] = [];
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const square = board[row][col];
      if (square.piece && square.piece.color === piece.color && square.piece.id !== piece.id) {
        // Distanza diagonale inclusa - tutte le 8 caselle intorno (chebyshev distance <= 1)
        const rowDiff = Math.abs(piece.position.row - row);
        const colDiff = Math.abs(piece.position.col - col);
        if (rowDiff <= 1 && colDiff <= 1) {
          allies.push(square.piece);
        }
      }
    }
  }
  return allies;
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
    // Pedone L2: Avanzata Tattica
    // Movimento: 1 casella in avanti (vuota) OPPURE 1 casella in diagonale (vuota o per catturare)
    // Cattura: SOLO in diagonale (come pedone base)
    
    const forwardDir = piece.color === 'white' ? -1 : 1;
    
    // 1 casella in avanti (solo se vuota)
    const forward = { row: piece.position.row + forwardDir, col: piece.position.col };
    if (isEmpty(board, forward)) {
      moves.push(forward);
    }
    
    // 1 casella in diagonale (vuota O per catturare)
    const diagonalDirs = piece.color === 'white'
      ? [{ row: -1, col: -1 }, { row: -1, col: 1 }]  // diagonali avanti
      : [{ row: 1, col: -1 }, { row: 1, col: 1 }];   // diagonali avanti per nero
    
    diagonalDirs.forEach(dir => {
      const pos = { row: piece.position.row + dir.row, col: piece.position.col + dir.col };
      if (isValidPosition(pos)) {
        if (isEmpty(board, pos)) {
          moves.push({ ...pos, isPawnL2Move: true });
        } else if (isEnemy(board, pos, piece.color)) {
          moves.push(pos);
        }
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
          moves.push(pos);
        }
        break;
      }
    }
  });
  
  return moves;
}

function getKnightMoves(piece: Piece, board: Square[][]): Position[] {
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
        if (piece.level >= 2 && isAlly(board, pos, piece.color) && !jumped) {
          jumped = true;
          continue;
        }
        // Cattura: SOLO se NON ha saltato (regola Alfiere L2)
        if (pieceAt.color !== piece.color && !jumped) {
          moves.push(pos);
        }
        break;
      }
    }
  });
  
  return moves;
}

function getQueenMoves(piece: Piece, board: Square[][]): Position[] {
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
  
  return moves;
}

function getKingMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const directions = [
    { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
    { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
  ];
  
  directions.forEach(dir => {
    const pos = { row: piece.position.row + dir.row, col: piece.position.col + dir.col };
    if (isValidPosition(pos) && (isEmpty(board, pos) || isEnemy(board, pos, piece.color))) {
      moves.push(pos);
    }
  });
  
  return moves;
}

export function getRookL2DiagonalMoves(piece: Piece, board: Square[][]): Position[] {
  if (piece.type !== 'rook' || piece.level < 2) return [];
  
  // Torre L2 può muovere diagonale solo 1 volta per turno
  if (piece.rookL2DiagonalUsedThisTurn) return [];
  
  const moves: Position[] = [];
  const diagonals = [
    { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
  ];
  
  diagonals.forEach(dir => {
    const pos = { row: piece.position.row + dir.row, col: piece.position.col + dir.col, isL2Ability: true, l2AbilityType: 'rook-diagonal' as const };
    if (isValidPosition(pos) && isEmpty(board, pos)) {
      moves.push(pos);
    }
  });
  
  return moves;
}

export function getKingL2DoubleMove(piece: Piece, board: Square[][]): Position[] {
  if (piece.type !== 'king' || piece.level < 2) return [];
  
  const moves: Position[] = [];
  const directions = [
    { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
    { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
  ];
  
  directions.forEach(dir => {
    for (let i = 2; i <= 2; i++) {
      const pos = { row: piece.position.row + dir.row * i, col: piece.position.col + dir.col * i, isL2Ability: true, l2AbilityType: 'king-double' as const };
      if (!isValidPosition(pos)) break;
      
      const pieceAt = getPieceAt(board, pos);
      if (pieceAt === null) {
        moves.push(pos);
      } else {
        break;
      }
    }
  });
  
  return moves;
}

export function getKnightL2ExtraMoves(piece: Piece, board: Square[][], from: Position): Position[] {
  if (piece.type !== 'knight' || piece.level < 2) return [];
  
  const moves: Position[] = [];
  const orthogonal = [
    { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
  ];
  
  orthogonal.forEach(dir => {
    const pos = { row: from.row + dir.row, col: from.col + dir.col, isL2Ability: true, l2AbilityType: 'knight-orthogonal' as const };
    if (isValidPosition(pos) && isEmpty(board, pos)) {
      moves.push(pos);
    }
  });
  
  return moves;
}

export function getKnightL2Moves(piece: Piece, board: Square[][]): Position[] {
  if (piece.type !== 'knight' || piece.level < 2) return [];
  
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
  });
  
  return moves;
}

export function countThroneSquaresControlledByQueen(board: Square[][], color: PieceColor): number {
  let queenBonus = 0;
  
  for (const thronePos of THRONE_SQUARES) {
    const piece = getPieceAt(board, thronePos);
    if (piece && piece.color === color && piece.type === 'queen' && piece.level >= 2) {
      // Regina L2 sul Trono: quella casella conta come 2
      queenBonus += 1; // +1 extra oltre alla casella normale
    }
  }
  
  return queenBonus;
}

function isSquareThreatened(board: Square[][], pos: Position, byColor: PieceColor): boolean {
  const directions = [
    { row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 },
    { row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 },
  ];
  
  for (const dir of directions) {
    for (let i = 1; i < BOARD_SIZE; i++) {
      const checkPos = { row: pos.row + dir.row * i, col: pos.col + dir.col * i };
      if (!isValidPosition(checkPos)) break;
      
      const piece = getPieceAt(board, checkPos);
      if (piece) {
        if (piece.color === byColor) {
          if (piece.type === 'king') {
            if (i === 1) return true;
          } else if (piece.type === 'queen') {
            return true;
          } else if (piece.type === 'rook' && (dir.row === 0 || dir.col === 0)) {
            return true;
          } else if (piece.type === 'bishop' && dir.row !== 0 && dir.col !== 0) {
            return true;
          }
        }
        break;
      }
    }
  }
  
  const knightMoves = [
    { row: -2, col: -1 }, { row: -2, col: 1 }, { row: -1, col: -2 }, { row: -1, col: 2 },
    { row: 1, col: -2 }, { row: 1, col: 2 }, { row: 2, col: -1 }, { row: 2, col: 1 },
  ];
  
  for (const move of knightMoves) {
    const checkPos = { row: pos.row + move.row, col: pos.col + move.col };
    const piece = getPieceAt(board, checkPos);
    if (piece && piece.color === byColor && piece.type === 'knight') {
      return true;
    }
  }
  
  const pawnDir = byColor === 'white' ? 1 : -1;
  const pawnCaptures = [
    { row: pos.row + pawnDir, col: pos.col - 1 },
    { row: pos.row + pawnDir, col: pos.col + 1 },
  ];
  
  for (const capturePos of pawnCaptures) {
    const piece = getPieceAt(board, capturePos);
    if (piece && piece.color === byColor && piece.type === 'pawn') {
      return true;
    }
  }
  
  return false;
}

function countThroneControl(board: Square[][], queenBonus: number): { white: number; black: number; whiteControlled: number[]; blackControlled: number[] } {
  const whiteControlled: number[] = [];
  const blackControlled: number[] = [];
  
  for (let i = 0; i < THRONE_SQUARES.length; i++) {
    const thronePos = THRONE_SQUARES[i];
    const piece = getPieceAt(board, thronePos);
    const whiteThreat = isSquareThreatened(board, thronePos, 'white');
    const blackThreat = isSquareThreatened(board, thronePos, 'black');
    
    if (piece) {
      // Se un pezzo occupa la casella ma è minacciato dal nemico = conteso
      if (piece.color === 'white' && !blackThreat) {
        whiteControlled.push(i);
      } else if (piece.color === 'black' && !whiteThreat) {
        blackControlled.push(i);
      }
      // Se minacciato = conteso, non conta per nessuno
    } else {
      // Casella vuota: controllo per minaccia non contestata
      if (whiteThreat && !blackThreat) {
        whiteControlled.push(i);
      } else if (blackThreat && !whiteThreat) {
        blackControlled.push(i);
      }
    }
  }
  
  return { 
    white: whiteControlled.length + (queenBonus > 0 ? queenBonus : 0), 
    black: blackControlled.length + (queenBonus < 0 ? Math.abs(queenBonus) : 0),
    whiteControlled,
    blackControlled
  };
}

export function checkSupportPromotion(board: Square[][], capturingPiece: Piece, capturedPos: Position): Piece[] {
  const promotedPieces: Piece[] = [];
  
  // Trova tutti i pezzi alleati L1 che minacciavano il pezzo catturato
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = board[row][col].piece;
      if (piece && piece.color === capturingPiece.color && piece.level === 1 && piece.id !== capturingPiece.id) {
        const moves = getValidMoves(piece, board, { 
          board, 
          currentPlayer: piece.color, 
          moveHistory: [],
          selectedPiece: null,
          validMoves: [],
          gameState: 'playing',
          warCryUsed: { white: false, black: false },
          warCryActive: false,
          warCryTurn: undefined,
          throneControlledSquares: { white: 0, black: 0 },
          throneConsecutiveTurns: { white: 0, black: 0 },
          throneCounters: { white: 0, black: 0 },
          pieceThroneTurns: {},
          pieceThroneThreats: {},
          mode: 'pvp',
          playerRole: 'white',
          isBoardFlipped: false,
          isThinking: false,
          lastMove: null,
          difficulty: 'insecure',
          language: 'en',
          aiCommentary: ''
        });
        if (moves.some(m => m.row === capturedPos.row && m.col === capturedPos.col)) {
          piece.level = 2;
          promotedPieces.push(piece);
        }
      }
    }
  }
  
  return promotedPieces;
}

/**
 * WAR CRY – RIDISPOSIZIONE REALE - makeMove
 * 
 * Gestisce mosse normali e War Cry swap.
 * 
 * Logica War Cry:
 * 1. SWAP: Scambia posizioni, marca hasSwappedThisTurn, turno rimane uguale
 * 2. MOVIMENTO POST-SWAP: Esegui movimento (no catture), disattiva War Cry, cambia turno
 * 3. MOVIMENTO NORMALE: Logica standard
 */
export function makeMove(game: Game, from: Position, to: Position): Game {
  const newGame = JSON.parse(JSON.stringify(game)) as Game;
  const piece = getPieceAt(newGame.board, from);
  if (!piece) return game;
  
  const captured = getPieceAt(newGame.board, to);
  
  // ========================================
  // WAR CRY SWAP (FASE 1: Scambio posizioni)
  // ========================================
  if (to.isWarCrySwap) {
    console.log('🔄 WAR CRY SWAP: Starting swap');
    
    const allySquare = newGame.board.flat().find(s => s.piece?.id === to.toPieceId);
    const allyPiece = allySquare?.piece;
    
    if (!allyPiece) {
      console.log('❌ WAR CRY SWAP: Ally not found');
      return game;
    }
    
    // Salva posizioni originali
    const pieceOriginalPos = { row: piece.position.row, col: piece.position.col };
    const allyOriginalPos = { row: allyPiece.position.row, col: allyPiece.position.col };
    
    // SCAMBIO POSIZIONI
    piece.position = { row: allyOriginalPos.row, col: allyOriginalPos.col };
    allyPiece.position = { row: pieceOriginalPos.row, col: pieceOriginalPos.col };
    
    newGame.board[piece.position.row][piece.position.col].piece = piece;
    newGame.board[allyPiece.position.row][allyPiece.position.col].piece = allyPiece;
    
    // Marca che ha fatto swap (per getValidMoves)
    piece.hasSwappedThisTurn = true;
    
    // CRITICO: Imposta swappedPieceId - SOLO questo pezzo può essere selezionato e muovere
    newGame.swappedPieceId = piece.id;
    
    // Il turno RIMANE allo stesso giocatore
    newGame.lastMove = { from: pieceOriginalPos, to: allyOriginalPos };
    newGame.selectedPiece = piece;
    newGame.validMoves = getValidMoves(piece, newGame.board, newGame);
    
    console.log('✅ WAR CRY SWAP: Completed. Piece', piece.id, 'can now move (no captures)');
    return newGame;
  }
  
  // ========================================
  // MOVIMENTO (normale o post-swap War Cry)
  // ========================================
  
  newGame.board[from.row][from.col].piece = null;
  piece.position = to;
  piece.hasMoved = true;
  
  // Marca se Torre L2 ha usato la mossa diagonale
  if (to.l2AbilityType === 'rook-diagonal') {
    piece.rookL2DiagonalUsedThisTurn = true;
  }
  
  const isEnemyCapture = captured && captured.color !== piece.color;
  
  if (isEnemyCapture) {
    if (captured.type === 'king') {
      newGame.gameState = piece.color === 'white' ? 'white-wins' : 'black-wins';
    }
    
    if (piece.level === 1) {
      piece.level = 2;
    }
    
    // SUPPORTO: Promuovi pezzi alleati L1 che minacciavano il pezzo catturato
    const supportedPieces = checkSupportPromotion(newGame.board, piece, to);
    if (supportedPieces.length > 0) {
      console.log('🎖️ Support promotions:', supportedPieces.map(p => p.id).join(', '));
    }
  }
  
  newGame.board[to.row][to.col].piece = piece;
  
  // Controllo Trono
  const whiteQueenBonus = countThroneSquaresControlledByQueen(newGame.board, 'white');
  const blackQueenBonus = countThroneSquaresControlledByQueen(newGame.board, 'black');
  const throneControl = countThroneControl(newGame.board, whiteQueenBonus - blackQueenBonus);
  newGame.throneControlledSquares.white = throneControl.white;
  newGame.throneControlledSquares.black = throneControl.black;
  
  // Controllo promozione per controllo Trono (2 turni consecutivi)
  if (piece.level === 1 && !captured) {
    const pieceThroneTurns = newGame.pieceThroneTurns[piece.id] || 0;
    const throneIndex = THRONE_SQUARES.findIndex(t => isSamePosition(t, to));
    
    if (throneIndex !== -1) {
      // Controlla se il pezzo controlla questa casella del Trono
      const controlledByThisColor = piece.color === 'white' 
        ? throneControl.whiteControlled.includes(throneIndex)
        : throneControl.blackControlled.includes(throneIndex);
      
      if (controlledByThisColor) {
        newGame.pieceThroneTurns[piece.id] = pieceThroneTurns + 1;
        if (pieceThroneTurns + 1 >= 2) {
          piece.level = 2;
        }
      }
    }
  }
  
  newGame.lastMove = { from, to };
  newGame.currentPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
  
  const previousPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
  
  // 🆕 BUG FIX 3: Promozione L2 per MINACCIA del Trono (>=2 caselle per 2 turni consecutivi)
  // Controlla tutti i pezzi L1 del giocatore precedente (quello che ha appena mosso)
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const currentPiece = newGame.board[row][col].piece;
      if (currentPiece && currentPiece.level === 1 && currentPiece.color === previousPlayer) {
        // Conta quante caselle Trono minaccia questo pezzo
        let threatenedThroneSquares = 0;
        for (const throneSquare of THRONE_SQUARES) {
          // Verifica se QUESTO specifico pezzo minaccia la casella
          const pieceMoves = getValidMoves(currentPiece, newGame.board, newGame);
          if (pieceMoves.some(m => isSamePosition(m, throneSquare))) {
            threatenedThroneSquares++;
          }
        }
        
        // Se minaccia almeno 2 caselle Trono
        if (threatenedThroneSquares >= 2) {
          const threatTurns = (newGame.pieceThroneThreats[currentPiece.id] || 0) + 1;
          newGame.pieceThroneThreats[currentPiece.id] = threatTurns;
          
          // Promuovi a L2 dopo 2 turni consecutivi
          if (threatTurns >= 2) {
            currentPiece.level = 2;
            console.log(`👑 THRONE THREAT PROMO: ${currentPiece.id} promoted to L2 (threatened ${threatenedThroneSquares} throne squares for ${threatTurns} turns)`);
          }
        } else {
          // Reset counter se non minaccia più >=2 caselle
          newGame.pieceThroneThreats[currentPiece.id] = 0;
        }
      }
    }
  }
  
  // Reset hasSwappedThisTurn e hasMovedThisTurn per tutti i pezzi del nuovo giocatore
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const square = newGame.board[row][col];
      if (square.piece && square.piece.color === newGame.currentPlayer) {
        square.piece.hasSwappedThisTurn = false;
        square.piece.hasMovedThisTurn = false;
        square.piece.rookL2DiagonalUsedThisTurn = false;
      }
    }
  }
  
  // Disattiva War Cry alla fine del turno
  if (newGame.warCryActive) {
    console.log('⚔️ WAR CRY: Deactivating at end of turn');
    newGame.warCryActive = false;
    newGame.warCryTurn = undefined;
    newGame.swappedPieceId = undefined;  // Reset anche swappedPieceId
  }
  
  // Gestione contatore Trono
  if (newGame.throneControlledSquares[previousPlayer] >= 3) {
    newGame.throneConsecutiveTurns[previousPlayer] += 1;
    newGame.throneCounters[previousPlayer] = Math.min(2, newGame.throneCounters[previousPlayer] + 1);
    
    if (newGame.throneConsecutiveTurns[previousPlayer] >= 2) {
      newGame.gameState = previousPlayer === 'white' ? 'white-wins' : 'black-wins';
    }
  } else {
    newGame.throneConsecutiveTurns[previousPlayer] = 0;
    newGame.throneCounters[previousPlayer] = Math.max(0, newGame.throneCounters[previousPlayer] - 1);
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

/**
 * WAR CRY – RIDISPOSIZIONE REALE
 * 
 * Attiva War Cry per il giocatore corrente.
 * 
 * Regole:
 * - Può essere attivato una sola volta per partita
 * - Solo all'inizio del turno del giocatore
 * - Solo se il Re NON è sotto minaccia
 */
export function activateWarCry(game: Game): Game {
  const newGame = JSON.parse(JSON.stringify(game)) as Game;
  const king = newGame.board.flat().find(s => s.piece?.type === 'king' && s.piece.color === newGame.currentPlayer)?.piece;
  
  console.log('=== WAR CRY ACTIVATION ATTEMPT ===');
  console.log('Current player:', newGame.currentPlayer);
  console.log('King found:', !!king);
  console.log('King position:', king?.position);
  
  // Controllo 1: Re deve esistere
  if (!king) {
    console.log('❌ BLOCKED: No king found');
    return game;
  }
  
  // Controllo 2: War Cry non ancora usato
  if (newGame.warCryUsed[newGame.currentPlayer]) {
    console.log('❌ BLOCKED: War Cry already used by', newGame.currentPlayer);
    return game;
  }
  
  // Controllo 3: Re NON deve essere sotto minaccia
  const enemyColor: PieceColor = newGame.currentPlayer === 'white' ? 'black' : 'white';
  if (isSquareThreatened(newGame.board, king.position, enemyColor)) {
    console.log('❌ BLOCKED: King is under attack');
    return game;
  }
  
  // Attivazione War Cry
  console.log('✅ ACTIVATING WAR CRY!');
  newGame.warCryUsed[newGame.currentPlayer] = true;
  newGame.warCryActive = true;
  newGame.warCryTurn = newGame.currentPlayer;
  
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
    warCryActive: false,
    throneControlledSquares: { white: 0, black: 0 },
    throneConsecutiveTurns: { white: 0, black: 0 },
    throneCounters: { white: 0, black: 0 },
    pieceThroneTurns: {},
    pieceThroneThreats: {},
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
