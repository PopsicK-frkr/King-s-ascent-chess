import { 
  BOARD_SIZE, 
  THRONE_SQUARES, 
  INITIAL_BOARD, 
  PRESSURE_CAP, 
  MAX_THRONE_POINTS, 
  MAX_L2_SLOTS
} from './constants';
import type { 
  Game, 
  Square, 
  Piece, 
  Position, 
  PieceColor
} from './constants';

// --- Utility Functions ---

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

export function isThroneSquare(pos: Position): boolean {
  return THRONE_SQUARES.some(t => isSamePosition(t, pos));
}

export function isEnemy(board: Square[][], pos: Position, color: PieceColor): boolean {
  const piece = getPieceAt(board, pos);
  return piece !== null && piece.color !== color;
}

export function isAlly(board: Square[][], pos: Position, color: PieceColor): boolean {
  const piece = getPieceAt(board, pos);
  return piece !== null && piece.color === color;
}

export function isEmpty(board: Square[][], pos: Position): boolean {
  return getPieceAt(board, pos) === null;
}

// --- Core Game Initialization ---

export function initializeGame(): Game {
  const board: Square[][] = [];
  for (let row = 0; row < BOARD_SIZE; row++) {
    board[row] = [];
    for (let col = 0; col < BOARD_SIZE; col++) {
      board[row][col] = {
        position: { row, col },
        piece: null,
        pressure: { white: 0, black: 0 },
        control: 'none'
      };
    }
  }

  // Deep copy initial pieces to avoid reference issues
  const initialPieces = JSON.parse(JSON.stringify(INITIAL_BOARD));
  
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if (initialPieces[row][col]) {
        board[row][col].piece = initialPieces[row][col];
      }
    }
  }

  return {
    board,
    currentPlayer: 'white',
    selectedPiece: null,
    validMoves: [],
    gameState: 'playing',
    winReason: null,
    moveHistory: [],
    thronePoints: { white: 0, black: 0 },
    queenMotivationUsed: { white: false, black: false },
    kingInvestitureUsed: { white: false, black: false },
    l2SlotsUsed: { white: 0, black: 0 },
    isMotivationActive: false,
    mode: 'pvp',
    playerRole: 'white',
    isBoardFlipped: false,
    isThinking: false,
    lastMove: null,
    difficulty: 'insecure',
    language: 'en',
    aiCommentary: '',
    pieceThroneTurns: {}
  };
}

// --- Movement Logic (L1 & L2) ---

export function getValidMoves(piece: Piece, game: Game): Position[] {
  const moves: Position[] = [];
  const board = game.board;

  // 1. Special Rule: Queen's Motivation
  if (game.isMotivationActive) {
     if (game.motivationPieceId) {
        // Post-swap: Only swapped piece can move
        if (piece.id !== game.motivationPieceId) return [];
        // Continue to standard moves calculation for this piece...
     } else {
        // Pre-swap: Only Queen can act (by swapping)
        if (piece.type === 'queen') {
           // Find allies within 5x5 (Radius 2)
           for (let r = 0; r < BOARD_SIZE; r++) {
             for (let c = 0; c < BOARD_SIZE; c++) {
               const p = board[r][c].piece;
               if (p && p.color === piece.color && p.id !== piece.id) {
                 const rowDiff = Math.abs(p.position.row - piece.position.row);
                 const colDiff = Math.abs(p.position.col - piece.position.col);
                 if (rowDiff <= 2 && colDiff <= 2) {
                   moves.push(p.position);
                 }
               }
             }
           }
           return moves; // Only swaps allowed
        } else {
           return []; // Other pieces blocked until swap
        }
     }
  }

  // 2. Standard Moves based on Type & Level
  let rawMoves: Position[] = [];

  switch (piece.type) {
    case 'pawn':
      rawMoves = getPawnMoves(piece, board);
      break;
    case 'rook':
      rawMoves = getRookMoves(piece, board);
      break;
    case 'knight':
      rawMoves = getKnightMoves(piece, board);
      break;
    case 'bishop':
      rawMoves = getBishopMoves(piece, board);
      break;
    case 'queen':
      rawMoves = getQueenMoves(piece, board);
      break;
    case 'king':
      rawMoves = getKingMoves(piece, board);
      break;
  }

  // 3. Filter Constraints
  for (const pos of rawMoves) {
    // Basic bounds check (already done by helpers, but safety first)
    if (!isValidPosition(pos)) continue;

    // Ally collision check (unless special L2 ability allows it? No, standard chess rules apply usually)
    // Exception: Queen's Motivation swap targets allies. But that's a special action, not a move.
    if (isAlly(board, pos, piece.color)) continue;

    // Motivation Constraint: "Nessuna cattura permessa in questo turno"
    if (game.isMotivationActive && isEnemy(board, pos, piece.color)) continue;

    moves.push(pos);
  }

  return moves;
}

function getPawnMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const dir = piece.color === 'white' ? -1 : 1;
  const startRow = piece.color === 'white' ? 6 : 1;

  // Forward 1
  const f1 = { row: piece.position.row + dir, col: piece.position.col };
  if (isValidPosition(f1) && isEmpty(board, f1)) {
    moves.push(f1);
    // Forward 2 (only if L1 and not moved)
    if (piece.level === 1 && !piece.hasMoved && piece.position.row === startRow) {
      const f2 = { row: piece.position.row + (dir * 2), col: piece.position.col };
      if (isValidPosition(f2) && isEmpty(board, f2)) {
        moves.push(f2);
      }
    }
  }

  // Captures (Diagonal)
  const captures = [
    { row: piece.position.row + dir, col: piece.position.col - 1 },
    { row: piece.position.row + dir, col: piece.position.col + 1 }
  ];
  for (const cap of captures) {
    if (isValidPosition(cap) && isEnemy(board, cap, piece.color)) {
      moves.push(cap);
    }
  }

  // L2 Ability: "Avanguardia" - Move diagonally (even empty)
  if (piece.level === 2) {
    const l2Diagonals = [
      { row: piece.position.row + dir, col: piece.position.col - 1 },
      { row: piece.position.row + dir, col: piece.position.col + 1 }
    ];
    for (const diag of l2Diagonals) {
      if (isValidPosition(diag) && isEmpty(board, diag)) {
        moves.push(diag);
      }
    }
  }

  return moves;
}

function getKnightMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const jumps = [
    { r: -2, c: -1 }, { r: -2, c: 1 },
    { r: -1, c: -2 }, { r: -1, c: 2 },
    { r: 1, c: -2 }, { r: 1, c: 2 },
    { r: 2, c: -1 }, { r: 2, c: 1 }
  ];

  for (const j of jumps) {
    const target = { row: piece.position.row + j.r, col: piece.position.col + j.c };
    if (isValidPosition(target)) moves.push(target);
    
    // L2 Ability: "Rompilinee" - Extra orthogonal step
    // "Salto a L + 1 passo ortogonale extra (non può catturare né dare scacco nel passo extra)"
    // Implementation: If the L-jump lands on empty square, check extensions.
    if (piece.level === 2 && isValidPosition(target) && isEmpty(board, target)) {
      const extensions = [
        { r: -1, c: 0 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: 0, c: 1 }
      ];
      for (const ext of extensions) {
        // Must be continuous direction? Rules say "orthogonal extra". 
        // Usually implies extending the momentum or expanding reach. 
        // Let's assume any orthogonal step from the landing point.
        const extTarget = { row: target.row + ext.r, col: target.col + ext.c };
        if (isValidPosition(extTarget) && isEmpty(board, extTarget)) {
           // L2 Knight cannot capture on the extra step.
           moves.push(extTarget);
        }
      }
    }
  }
  return moves;
}

function getBishopMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const dirs = [{r: -1, c: -1}, {r: -1, c: 1}, {r: 1, c: -1}, {r: 1, c: 1}];

  for (const d of dirs) {
    let jumped = false; // L2 Capability: Scavalca 1 pezzo
    for (let i = 1; i < BOARD_SIZE; i++) {
      const target = { row: piece.position.row + (d.r * i), col: piece.position.col + (d.c * i) };
      if (!isValidPosition(target)) break;

      const targetPiece = getPieceAt(board, target);
      if (!targetPiece) {
        moves.push(target);
      } else {
        // Collision
        if (piece.level === 2 && !jumped) {
          // L2: Jump over FIRST piece (ally or enemy)
          // "Se scavalca, non può catturare" -> The square occupied by the jumped piece is NOT a valid move, but squares beyond are.
          jumped = true; 
          continue; 
        } else {
          // Standard capture or stop
          moves.push(target); // Filter handles ally/enemy later
          break; // Stop scanning this direction
        }
      }
    }
  }
  return moves;
}

function getRookMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const dirs = [{r: -1, c: 0}, {r: 1, c: 0}, {r: 0, c: -1}, {r: 0, c: 1}];

  // Standard Orthogonal
  for (const d of dirs) {
    for (let i = 1; i < BOARD_SIZE; i++) {
      const target = { row: piece.position.row + (d.r * i), col: piece.position.col + (d.c * i) };
      if (!isValidPosition(target)) break;
      const targetPiece = getPieceAt(board, target);
      moves.push(target);
      if (targetPiece) break;
    }
  }

  // L2 Ability: "Bastione" - Diagonal up to 2 squares
  // "Se muove in diagonale, cattura solo pezzi L1"
  if (piece.level === 2) {
    const diagDirs = [{r: -1, c: -1}, {r: -1, c: 1}, {r: 1, c: -1}, {r: 1, c: 1}];
    for (const d of diagDirs) {
      for (let i = 1; i <= 2; i++) {
        const target = { row: piece.position.row + (d.r * i), col: piece.position.col + (d.c * i) };
        if (!isValidPosition(target)) break;
        const targetPiece = getPieceAt(board, target);
        
        if (!targetPiece) {
           moves.push(target);
        } else {
           // Can only capture L1
           if (targetPiece.color !== piece.color && targetPiece.level === 1) {
             moves.push(target);
           }
           break;
        }
      }
    }
  }

  return moves;
}

function getQueenMoves(piece: Piece, board: Square[][]): Position[] {
  // Queen combines Rook (L1) and Bishop (L1) movement logic.
  // Note: V3.5 manual doesn't mention Queen L2 evolution abilities, so she likely stays standard movement 
  // but has the "Motivation" special ability button.
  const moves: Position[] = [];
  const dirs = [
    {r: -1, c: 0}, {r: 1, c: 0}, {r: 0, c: -1}, {r: 0, c: 1}, // Rook
    {r: -1, c: -1}, {r: -1, c: 1}, {r: 1, c: -1}, {r: 1, c: 1} // Bishop
  ];

  for (const d of dirs) {
    for (let i = 1; i < BOARD_SIZE; i++) {
      const target = { row: piece.position.row + (d.r * i), col: piece.position.col + (d.c * i) };
      if (!isValidPosition(target)) break;
      const targetPiece = getPieceAt(board, target);
      moves.push(target);
      if (targetPiece) break;
    }
  }
  return moves;
}

function getKingMoves(piece: Piece, board: Square[][]): Position[] {
  const moves: Position[] = [];
  const dirs = [
    {r: -1, c: 0}, {r: 1, c: 0}, {r: 0, c: -1}, {r: 0, c: 1},
    {r: -1, c: -1}, {r: -1, c: 1}, {r: 1, c: -1}, {r: 1, c: 1}
  ];
  for (const d of dirs) {
    const target = { row: piece.position.row + d.r, col: piece.position.col + d.c };
    if (isValidPosition(target)) {
       const targetPiece = getPieceAt(board, target);
       if (targetPiece === null || targetPiece.color !== piece.color) {
         moves.push(target);
       }
    }
  }
  return moves;
}

// --- Throne Mechanics ---

export function calculatePressure(game: Game): Game {
  const board = game.board;
  
  // Reset pressure
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      board[r][c].pressure = { white: 0, black: 0 };
    }
  }

  // Calculate pressure for each Throne Square
  for (const tSq of THRONE_SQUARES) {
    const square = board[tSq.row][tSq.col];
    
    // 1. Occupation
    if (square.piece) {
      if (square.piece.color === 'white') square.pressure.white += 1;
      else square.pressure.black += 1;
      
      // Bonus: L2 Bishop lands on throne (Just moved)
      // We need to check if this piece just moved here.
      if (square.piece.level === 2 && square.piece.type === 'bishop' && 
          game.lastMove && isSamePosition(game.lastMove.to, tSq)) {
         if (square.piece.color === 'white') square.pressure.white += 1;
         else square.pressure.black += 1;
      }
    }

    // 2. Attack / Aiming
    // We need to iterate ALL pieces and check if they target this square
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const piece = board[r][c].piece;
        if (!piece) continue;

        const attacks = getAttackSquares(piece, board);
        if (attacks.some(a => isSamePosition(a, tSq))) {
          const pressureValue = 1;
          // Bonus: L2 Pawn (+1P constant)
          // "Solo il Pedone L2 (+1P costante)... forniscono bonus numerici extra."
          // Assuming this applies to threat as well
          const bonus = (piece.level === 2 && piece.type === 'pawn') ? 1 : 0;
          
          if (piece.color === 'white') square.pressure.white += (pressureValue + bonus);
          else square.pressure.black += (pressureValue + bonus);
        }
      }
    }
    
    // Cap at 3
    square.pressure.white = Math.min(square.pressure.white, PRESSURE_CAP);
    square.pressure.black = Math.min(square.pressure.black, PRESSURE_CAP);
    
    // Determine Control
    if (square.pressure.white > square.pressure.black) square.control = 'white';
    else if (square.pressure.black > square.pressure.white) square.control = 'black';
    else if (square.pressure.white > 0 && square.pressure.white === square.pressure.black) square.control = 'contested';
    else square.control = 'none';
  }
  
  return game;
}

// Helper to get squares a piece attacks (distinct from valid moves, e.g., Pawn diagonal)
function getAttackSquares(piece: Piece, board: Square[][]): Position[] {
  // Simplified logic: reuse getValidMoves but ignore some constraints?
  // For Pawns, attacks are strictly diagonal.
  if (piece.type === 'pawn') {
    const dir = piece.color === 'white' ? -1 : 1;
    const attacks = [
      { row: piece.position.row + dir, col: piece.position.col - 1 },
      { row: piece.position.row + dir, col: piece.position.col + 1 }
    ];
    return attacks.filter(isValidPosition);
  }
  // For others, roughly same as move (excluding L2 non-capture moves like extra steps if they don't count as threats)
  // L2 Pawn "Avanguardia" moves forward/diagonal empty. But threat is diagonal.
  // We'll trust getValidMoves logic for now, filtering out non-captures for L2 specials if needed.
  return getValidMoves(piece, { ...createDummyGame(board), board }); 
}

function createDummyGame(_board: Square[][]): Game {
    return initializeGame(); // Just for type satisfaction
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


// --- Turn End & Evaluation ---

export function endTurn(game: Game): Game {
  // 1. Calculate Pressure
  game = calculatePressure(game);
  
  // 2. Update Throne Points
  let whiteControlCount = 0;
  let blackControlCount = 0;
  
  for (const tSq of THRONE_SQUARES) {
    const ctrl = game.board[tSq.row][tSq.col].control;
    if (ctrl === 'white') whiteControlCount++;
    if (ctrl === 'black') blackControlCount++;
  }
  
  // White Update
  if (whiteControlCount >= 3) game.thronePoints.white = Math.min(game.thronePoints.white + 1, MAX_THRONE_POINTS);
  else if (whiteControlCount === 0) game.thronePoints.white = Math.max(game.thronePoints.white - 1, 0);
  
  // Black Update
  if (blackControlCount >= 3) game.thronePoints.black = Math.min(game.thronePoints.black + 1, MAX_THRONE_POINTS);
  else if (blackControlCount === 0) game.thronePoints.black = Math.max(game.thronePoints.black - 1, 0);
  
  // 3. Check Evolution Conditions
  checkEvolutionEvents(game);

  // 4. Check Win Conditions
  if (game.thronePoints.white >= MAX_THRONE_POINTS) {
    game.gameState = 'white-wins';
    game.winReason = 'ascension';
  } else if (game.thronePoints.black >= MAX_THRONE_POINTS) {
    game.gameState = 'black-wins';
    game.winReason = 'ascension';
  }

  // 5. Switch Player (if not handled by special ability skipping)
  // Note: makeMove handles player switch usually.
  
  return game;
}

function checkEvolutionEvents(game: Game) {
  // Survival: "Resta nel Trono per 2 turni consecutivi"
  // Needs state tracking: pieceThroneTurns
  
  for (let r=0; r<BOARD_SIZE; r++) {
    for (let c=0; c<BOARD_SIZE; c++) {
      const piece = game.board[r][c].piece;
      if (piece && piece.level === 1) {
        if (isThroneSquare(piece.position)) {
           game.pieceThroneTurns[piece.id] = (game.pieceThroneTurns[piece.id] || 0) + 1;
           if (game.pieceThroneTurns[piece.id] >= 2 && game.l2SlotsUsed[piece.color] < MAX_L2_SLOTS) {
             evolvePiece(game, piece);
           }
        } else {
           game.pieceThroneTurns[piece.id] = 0;
        }
      }
    }
  }
}

export function evolvePiece(game: Game, piece: Piece) {
  if (piece.level === 2) return;
  if (game.l2SlotsUsed[piece.color] >= MAX_L2_SLOTS) return;
  
  piece.level = 2;
  piece.justEvolved = true;
  game.l2SlotsUsed[piece.color]++;
}

// --- Action Handlers ---

export function makeMove(game: Game, from: Position, to: Position): Game {
  // Logic to execute move, handle capture, switch turn
  const newGame = JSON.parse(JSON.stringify(game)) as Game;
  const board = newGame.board;
  const piece = getPieceAt(board, from);
  const target = getPieceAt(board, to);

  if (!piece) return game;

  // Evolution on Capture L2 or Throne
  // "Cattura nel Trono o elimina un pezzo L2 nemico"
  const isCapture = target !== null;
  if (isCapture && piece.level === 1 && newGame.l2SlotsUsed[piece.color] < MAX_L2_SLOTS) {
    if (isThroneSquare(to) || target.level === 2) {
      evolvePiece(newGame, piece);
    }
  }

  // Handle Regicide
  if (target && target.type === 'king') {
    newGame.gameState = piece.color === 'white' ? 'white-wins' : 'black-wins';
    newGame.winReason = 'regicide';
  }

  // Execute Move
  board[to.row][to.col].piece = piece;
  board[from.row][from.col].piece = null;
  piece.position = to;
  piece.hasMoved = true;
  
  // Clear motivation state
  if (newGame.isMotivationActive) {
    newGame.isMotivationActive = false;
    newGame.motivationPieceId = undefined;
    newGame.queenMotivationUsed[piece.color] = true;
  }

  newGame.lastMove = { from, to };
  newGame.moveHistory.push({
    piece: { ...piece }, from, to, captured: target ? { ...target } : undefined
  });

  if (newGame.gameState === 'playing') {
      // Switch Turn
      newGame.currentPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
      // Recalculate Logic
      return endTurn(newGame);
  }
  
  return newGame;
}

export function activateQueenMotivation(game: Game): Game {
  // "Si scambia con un alleato (Re incluso) entro raggio 5x5."
  // UI logic should filter valid swap targets. Here we just set flag.
  if (game.queenMotivationUsed[game.currentPlayer]) return game;
  
  const newGame = { ...game };
  newGame.isMotivationActive = true;
  // Note: Actual swap logic needs a specific function or be handled in makeMove? 
  // The swap is an action, not a standard move. 
  // We need a specific function `executeSwap(game, queenPos, allyPos)`
  return newGame;
}

export function executeSwap(game: Game, pos1: Position, pos2: Position): Game {
    const newGame = JSON.parse(JSON.stringify(game)) as Game;
    const p1 = getPieceAt(newGame.board, pos1);
    const p2 = getPieceAt(newGame.board, pos2);
    
    if(!p1 || !p2) return game;
    
    // Swap
    newGame.board[pos1.row][pos1.col].piece = p2;
    newGame.board[pos2.row][pos2.col].piece = p1;
    p1.position = pos2;
    p2.position = pos1;
    
    // Set motivation lock
    // "Dopo lo scambio, solo il pezzo scambiato deve muoversi" -> The Queen initiated it.
    // If Queen is p1, and swapped with p2. Who moves? "Il pezzo scambiato" (the ally?).
    // Usually "swapped piece" implies the one that wasn't the initiator, OR the Queen itself in new pos?
    // Let's assume the Ally moves.
    const ally = p1.type === 'queen' ? p2 : p1;
    newGame.motivationPieceId = ally.id; 
    
    // Motivation is used AFTER the turn completes (after the forced move)
    
    return newGame;
}

export function activateKingInvestiture(game: Game, targetPieceId: string): Game {
  if (game.kingInvestitureUsed[game.currentPlayer]) return game;
  
  const newGame = JSON.parse(JSON.stringify(game)) as Game;
  
  // Find piece
  let targetPiece: Piece | null = null;
  for(let r=0; r<BOARD_SIZE; r++) {
    for(let c=0; c<BOARD_SIZE; c++) {
      const p = newGame.board[r][c].piece;
      if(p && p.id === targetPieceId) targetPiece = p;
    }
  }

  if (targetPiece && targetPiece.level === 1 && newGame.l2SlotsUsed[targetPiece.color] < MAX_L2_SLOTS) {
    evolvePiece(newGame, targetPiece);
    newGame.kingInvestitureUsed[newGame.currentPlayer] = true;
    
    // "Consuma l'intero turno"
    newGame.currentPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
    return endTurn(newGame);
  }

  return game;
}
