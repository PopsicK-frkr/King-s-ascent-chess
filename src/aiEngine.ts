import type { Game, Piece, Position, PieceColor } from './constants';
import { isThroneSquare, getValidMoves, getPieceAt, isSamePosition } from './gameLogic';

// Valori dei pezzi (in centesimi di pedone)
const PIECE_VALUES: Record<string, number> = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 20000,
};

// Trova il re di un colore
function findKing(game: Game, color: PieceColor): Piece | null {
  const square = game.board.flat().find(s => s.piece?.type === 'king' && s.piece.color === color);
  return square?.piece || null;
}

// Conta quanti pezzi nemici possono catturare una posizione
function countAttackers(game: Game, position: Position, byColor: PieceColor): number {
  let count = 0;
  for (const square of game.board.flat()) {
    const piece = square.piece;
    if (!piece || piece.color !== byColor) continue;
    
    const moves = getValidMoves(piece, game.board, game);
    if (moves.some(m => isSamePosition(m, position))) {
      count++;
    }
  }
  return count;
}

// Verifica se una mossa mette il proprio re in pericolo
function isKingSafeAfterMove(game: Game, piece: Piece, to: Position): boolean {
  // Crea una copia del gioco
  const testGame = JSON.parse(JSON.stringify(game)) as Game;
  const testPiece = testGame.board[piece.position.row][piece.position.col].piece;
  
  if (!testPiece) return false;
  
  // Esegui la mossa nella copia
  testGame.board[piece.position.row][piece.position.col].piece = null;
  testPiece.position = { ...to };
  testGame.board[to.row][to.col].piece = testPiece;
  testGame.currentPlayer = testGame.currentPlayer === 'white' ? 'black' : 'white';
  
  // Trova il re
  const king = findKing(testGame, piece.color);
  if (!king) return false;
  
  // Conta chi può attaccare il re dopo la mossa
  const enemyColor = piece.color === 'white' ? 'black' : 'white';
  const threatsAfter = countAttackers(testGame, king.position, enemyColor);
  
  // Il re è sicuro se nessuno può catturarlo
  return threatsAfter === 0;
}

// Verifica se catturare un pezzo mette il re in pericolo (sacrificio)
function isSafeCapture(game: Game, piece: Piece, to: Position, _target: Piece): boolean {
  // Se stiamo catturando con il re, verifica che sia sicuro
  if (piece.type === 'king') {
    return isKingSafeAfterMove(game, piece, to);
  }
  
  // Per altri pezzi: verifica che dopo la cattura il re sia sicuro
  return isKingSafeAfterMove(game, piece, to);
}

// Trova tutte le mosse possibili con valutazione
function findAllMoves(game: Game): Array<{
  piece: Piece;
  from: Position;
  to: Position;
  target: Piece | null;
  value: number;
  isKingCapture: boolean;
  isThroneMove: boolean;
}> {
  const moves: Array<{
    piece: Piece;
    from: Position;
    to: Position;
    target: Piece | null;
    value: number;
    isKingCapture: boolean;
    isThroneMove: boolean;
  }> = [];
  
  const playerColor = game.currentPlayer;
  
  for (const square of game.board.flat()) {
    const piece = square.piece;
    if (!piece || piece.color !== playerColor) continue;
    
    const validMoves = getValidMoves(piece, game.board, game);
    
    for (const move of validMoves) {
      const target = getPieceAt(game.board, move);
      let value = 0;
      let isKingCapture = false;
      let isThroneMove = false;
      
      // Cattura del re = vittoria
      if (target?.type === 'king') {
        isKingCapture = true;
        value = 1000000;
      }
      // Altre catture
      else if (target) {
        value = PIECE_VALUES[target.type];
        
        // Bonus per catturare pezzi potenziati
        if (target.level === 2) value += 100;
        if (target.level === 3) value += 300;
        
        // Malus se la cattura è pericolosa (ci esponiamo)
        if (!isSafeCapture(game, piece, move, target)) {
          value -= PIECE_VALUES[piece.type] * 2; // Non vale la candela
        }
      }
      
      // Conquista del trono con il re
      if (piece.type === 'king' && isThroneSquare(move)) {
        // Valuta se è sicuro conquistare il trono
        const enemyColor = playerColor === 'white' ? 'black' : 'white';
        const threatsAtThrone = countAttackers(game, move, enemyColor);
        
        if (threatsAtThrone === 0) {
          isThroneMove = true;
          value += 5000; // Ottima mossa se sicura
        } else {
          value -= 5000; // Pericoloso, evita
        }
      }
      
      // Salire di livello
      if (target && piece.level < 3 && piece.type !== 'queen') {
        value += 200 * (3 - piece.level);
      }
      
      // Posizione migliore (centro)
      const centerDist = Math.abs(move.row - 3.5) + Math.abs(move.col - 3.5);
      value += (7 - centerDist) * 10;
      
      // Pezzi potenziati preferiscono muoversi
      if (piece.level === 2) value += 30;
      if (piece.level === 3) value += 80;
      
      moves.push({
        piece,
        from: piece.position,
        to: move,
        target,
        value,
        isKingCapture,
        isThroneMove,
      });
    }
  }
  
  return moves;
}

// Trova la mossa migliore
export function findBestMove(game: Game, _isFlipped: boolean): { from: Position; to: Position } | null {
  const moves = findAllMoves(game);
  
  if (moves.length === 0) return null;
  
  // FILTRO 1: Catture del re (vittoria immediata)
  const kingCaptures = moves.filter(m => m.isKingCapture);
  if (kingCaptures.length > 0) {
    const move = kingCaptures[0];
    return { from: move.from, to: move.to };
  }
  
  // FILTRO 2: Catture sicure ordinate per valore
  const safeCaptures = moves.filter(m => {
    if (!m.target) return false;
    // Deve essere sicura (il re non deve essere in pericolo dopo)
    return isKingSafeAfterMove(game, m.piece, m.to);
  }).sort((a, b) => b.value - a.value);
  
  if (safeCaptures.length > 0) {
    // Prendi la cattura più preziosa
    const bestCapture = safeCaptures[0];
    
    // Se ci sono catture di valore simile, preferisci quella che salta meno
    const similarCaptures = safeCaptures.filter(m => m.value >= bestCapture.value * 0.9);
    const chosen = similarCaptures[Math.floor(Math.random() * similarCaptures.length)];
    
    return { from: chosen.from, to: chosen.to };
  }
  
  // FILTRO 3: Conquista del trono (se sicura)
  const throneMoves = moves.filter(m => m.isThroneMove && m.value > 0);
  if (throneMoves.length > 0) {
    return { from: throneMoves[0].from, to: throneMoves[0].to };
  }
  
  // FILTRO 4: Mosse difensive (se il re è minacciato)
  const king = findKing(game, game.currentPlayer);
  if (king) {
    const enemyColor = game.currentPlayer === 'white' ? 'black' : 'white';
    const kingThreats = countAttackers(game, king.position, enemyColor);
    
    if (kingThreats > 0) {
      // Cerca mosse che riducono le minacce al re
      const defensiveMoves = moves.filter(m => {
        // Muovi un pezzo a difendere il re
        const distToKing = Math.abs(m.to.row - king.position.row) + Math.abs(m.to.col - king.position.col);
        return distToKing <= 2;
      }).sort((a, b) => b.value - a.value);
      
      if (defensiveMoves.length > 0) {
        // Filtra solo quelle sicure
        const safeDefensive = defensiveMoves.filter(m => isKingSafeAfterMove(game, m.piece, m.to));
        if (safeDefensive.length > 0) {
          return { from: safeDefensive[0].from, to: safeDefensive[0].to };
        }
      }
      
      // Se nessuna difesa buona, muovi il re in sicurezza
      const kingMoves = moves.filter(m => m.piece.type === 'king');
      const safeKingMoves = kingMoves.filter(m => {
        // Verifica che la nuova posizione sia sicura
        const testGame = JSON.parse(JSON.stringify(game)) as Game;
        const testKing = testGame.board[king.position.row][king.position.col].piece;
        if (testKing) {
          testGame.board[king.position.row][king.position.col].piece = null;
          testKing.position = { ...m.to };
          testGame.board[m.to.row][m.to.col].piece = testKing;
          testGame.currentPlayer = testGame.currentPlayer === 'white' ? 'black' : 'white';
          
          const threats = countAttackers(testGame, m.to, enemyColor);
          return threats === 0;
        }
        return false;
      }).sort((a, b) => b.value - a.value);
      
      if (safeKingMoves.length > 0) {
        return { from: safeKingMoves[0].from, to: safeKingMoves[0].to };
      }
    }
  }
  
  // FILTRO 5: Mosse di sviluppo (pezzi non mossi)
  const developmentMoves = moves.filter(m => {
    if (!m.piece.hasMoved && m.piece.type !== 'king') {
      return isKingSafeAfterMove(game, m.piece, m.to);
    }
    return false;
  }).sort((a, b) => b.value - a.value);
  
  if (developmentMoves.length > 0) {
    return { from: developmentMoves[0].from, to: developmentMoves[0].to };
  }
  
  // FILTRO 6: Miglior mossa generale (deve essere sicura)
  const safeMoves = moves.filter(m => isKingSafeAfterMove(game, m.piece, m.to));
  safeMoves.sort((a, b) => b.value - a.value);
  
  if (safeMoves.length > 0) {
    // Prendi una delle migliori mosse (top 3)
    const topMoves = safeMoves.slice(0, Math.min(3, safeMoves.length));
    const chosen = topMoves[Math.floor(Math.random() * topMoves.length)];
    return { from: chosen.from, to: chosen.to };
  }
  
  // Disperazione: qualunque mossa (non dovrebbe succedere)
  return { from: moves[0].from, to: moves[0].to };
}

// Decidi se usare il Grido di Guerra
export function shouldUseWarCry(game: Game): boolean {
  const aiColor = game.currentPlayer;
  const king = findKing(game, aiColor);
  
  if (!king || game.warCryUsed[aiColor]) return false;
  
  // Conta pezzi adiacenti al re
  const adjacentPieces: Piece[] = [];
  for (const square of game.board.flat()) {
    const piece = square.piece;
    if (!piece || piece.color !== aiColor) continue;
    
    const rowDiff = Math.abs(piece.position.row - king.position.row);
    const colDiff = Math.abs(piece.position.col - king.position.col);
    
    if (rowDiff <= 1 && colDiff <= 1 && (rowDiff > 0 || colDiff > 0)) {
      adjacentPieces.push(piece);
    }
  }
  
  // Caso 1: 2+ pezzi potenziati vicini al re
  if (adjacentPieces.length >= 2) {
    const strongPieces = adjacentPieces.filter(p => p.level >= 2);
    const heroPieces = adjacentPieces.filter(p => p.level === 3);
    
    if (heroPieces.length >= 1) return true;
    if (strongPieces.length >= 2) return true;
  }
  
  // Caso 2: Re minacciato e serve fuggire
  const enemyColor = aiColor === 'white' ? 'black' : 'white';
  const kingThreats = countAttackers(game, king.position, enemyColor);
  
  if (kingThreats >= 2) {
    const defenders = adjacentPieces.filter(p => p.level >= 2);
    if (defenders.length > 0) return true;
  }
  
  // Caso 3: Opportunità di conquistare il trono
  if (isThroneSquare(king.position)) {
    const enemyPieces = game.board.flat().filter(s => s.piece?.color === enemyColor).length;
    if (enemyPieces >= 3 && adjacentPieces.length >= 2) return true;
  }
  
  return false;
}

// Wrapper per la mossa AI con delay
export function getAIMove(game: Game, isFlipped: boolean): Promise<{ from: Position; to: Position } | null> {
  return new Promise((resolve) => {
    // Prima velocemente controlla se c'è cattura del re
    const playerColor = game.currentPlayer;
    for (const square of game.board.flat()) {
      const piece = square.piece;
      if (!piece || piece.color !== playerColor) continue;
      
      const moves = getValidMoves(piece, game.board, game);
      for (const move of moves) {
        const target = getPieceAt(game.board, move);
        if (target?.type === 'king') {
          // Vittoria immediata, non aspettare
          setTimeout(() => {
            resolve({ from: piece.position, to: move });
          }, 500);
          return;
        }
      }
    }
    
    // Altrimenti calcola normalmente con delay
    setTimeout(() => {
      const bestMove = findBestMove(game, isFlipped);
      resolve(bestMove);
    }, 3000);
  });
}
