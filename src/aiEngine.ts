import type { Game, Piece, Position, PieceColor, Difficulty } from './constants';
import { isThroneSquare, getValidMoves, getPieceAt } from './gameLogic';

// Valori dei pezzi (in centesimi di pedone)
const PIECE_VALUES: Record<string, number> = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 20000,
};

// Piece-square tables per valutazione posizionale
const PAWN_TABLE = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_TABLE = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_TABLE = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_TABLE = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_TABLE = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_TABLE = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

interface EvaluatedMove {
  from: Position;
  to: Position;
  score: number;
  useWarCry: boolean;
}

export class KingsAscentAI {
  private readonly DEPTH_MAP: Record<Difficulty, number> = {
    insecure: 1,
    buddy: 2,
    optimus: 3,
    knowitall: 4,
  };

  private readonly MISTAKE_CHANCE: Record<Difficulty, number> = {
    insecure: 0.5,
    buddy: 0.3,
    optimus: 0.15,
    knowitall: 0.05,
  };

  async getBestMove(game: Game, difficulty: Difficulty): Promise<EvaluatedMove | null> {
    const depth = this.DEPTH_MAP[difficulty];
    const color = game.currentPlayer;
    
    // Get all possible moves
    const allMoves = this.getAllPossibleMoves(game, color);
    
    if (allMoves.length === 0) return null;

    // Quick win check
    for (const move of allMoves) {
      const target = getPieceAt(game.board, move.to);
      if (target?.type === 'king') {
        return { from: move.from, to: move.to, score: 100000, useWarCry: false };
      }
    }

    // Evaluate each move with minimax
    const evaluatedMoves: EvaluatedMove[] = [];
    
    for (const move of allMoves) {
      const testGame = this.simulateMove(game, move.from, move.to);
      const score = this.minimax(testGame, depth - 1, -Infinity, Infinity, false, color);
      evaluatedMoves.push({
        from: move.from,
        to: move.to,
        score,
        useWarCry: false,
      });
    }

    // Sort by score (descending for maximizing player)
    evaluatedMoves.sort((a, b) => b.score - a.score);

    // Apply difficulty-based mistakes
    if (Math.random() < this.MISTAKE_CHANCE[difficulty] && evaluatedMoves.length > 1) {
      // Pick from top 3 moves randomly
      const topMoves = evaluatedMoves.slice(0, Math.min(3, evaluatedMoves.length));
      const selected = topMoves[Math.floor(Math.random() * topMoves.length)];
      
      // Sometimes pick a clearly worse move for insecure/buddy
      if ((difficulty === 'insecure' || difficulty === 'buddy') && Math.random() < 0.3) {
        const worseMoves = evaluatedMoves.slice(Math.floor(evaluatedMoves.length * 0.3));
        if (worseMoves.length > 0) {
          return worseMoves[Math.floor(Math.random() * worseMoves.length)];
        }
      }
      
      return selected;
    }

    // Consider War Cry
    const bestMove = evaluatedMoves[0];
    if (!game.warCryUsed[color] && this.shouldUseWarCry(game, color)) {
      bestMove.useWarCry = true;
    }

    return bestMove;
  }

  private getAllPossibleMoves(game: Game, color: PieceColor): { from: Position; to: Position }[] {
    const moves: { from: Position; to: Position }[] = [];
    
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = game.board[row][col].piece;
        if (piece && piece.color === color) {
          const validMoves = getValidMoves(piece, game.board, game);
          validMoves.forEach(to => {
            moves.push({ from: { row, col }, to });
          });
        }
      }
    }
    
    return moves;
  }

  private simulateMove(game: Game, from: Position, to: Position): Game {
    const newGame = JSON.parse(JSON.stringify(game)) as Game;
    const piece = newGame.board[from.row][from.col].piece;
    if (!piece) return newGame;
    
    const captured = newGame.board[to.row][to.col].piece;
    
    // Execute move
    newGame.board[from.row][from.col].piece = null;
    piece.position = { ...to };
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
    
    // Handle throne
    if (piece.type === 'king') {
      if (isThroneSquare(to)) {
        newGame.throneControl[piece.color] = true;
      } else {
        newGame.throneControl[piece.color] = false;
        newGame.throneTurns[piece.color] = 0;
      }
    }
    
    // Change turn
    const previousPlayer = newGame.currentPlayer;
    newGame.currentPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
    newGame.warCryActive[previousPlayer] = false;
    
    // Handle throne turns
    if (newGame.throneControl[previousPlayer]) {
      const kingInThrone = newGame.board.flat().find(s => 
        s.piece?.type === 'king' && 
        s.piece.color === previousPlayer &&
        isThroneSquare(s.piece.position)
      )?.piece;
      
      if (kingInThrone) {
        newGame.throneTurns[previousPlayer] += 1;
        if (newGame.throneTurns[previousPlayer] >= 3) {
          newGame.gameState = previousPlayer === 'white' ? 'white-wins' : 'black-wins';
        }
      } else {
        newGame.throneControl[previousPlayer] = false;
        newGame.throneTurns[previousPlayer] = 0;
      }
    }
    
    return newGame;
  }

  private minimax(
    game: Game,
    depth: number,
    alpha: number,
    beta: number,
    isMaximizing: boolean,
    aiColor: PieceColor
  ): number {
    if (depth === 0 || game.gameState !== 'playing') {
      return this.evaluatePosition(game, aiColor);
    }

    const currentColor = game.currentPlayer;
    const allMoves = this.getAllPossibleMoves(game, currentColor);

    if (allMoves.length === 0) {
      return isMaximizing ? -100000 : 100000;
    }

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (const move of allMoves) {
        const newGame = this.simulateMove(game, move.from, move.to);
        const eval_ = this.minimax(newGame, depth - 1, alpha, beta, false, aiColor);
        maxEval = Math.max(maxEval, eval_);
        alpha = Math.max(alpha, eval_);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const move of allMoves) {
        const newGame = this.simulateMove(game, move.from, move.to);
        const eval_ = this.minimax(newGame, depth - 1, alpha, beta, true, aiColor);
        minEval = Math.min(minEval, eval_);
        beta = Math.min(beta, eval_);
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  private evaluatePosition(game: Game, aiColor: PieceColor): number {
    if (game.gameState === 'white-wins') {
      return aiColor === 'white' ? 100000 : -100000;
    }
    if (game.gameState === 'black-wins') {
      return aiColor === 'black' ? 100000 : -100000;
    }

    let score = 0;
    const enemyColor = aiColor === 'white' ? 'black' : 'white';

    // Material and positional evaluation
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = game.board[row][col].piece;
        if (piece) {
          const pieceValue = this.getPieceValue(piece, row, col);
          if (piece.color === aiColor) {
            score += pieceValue;
          } else {
            score -= pieceValue;
          }
        }
      }
    }

    // Throne control
    const aiKing = this.findKing(game, aiColor);
    const enemyKing = this.findKing(game, enemyColor);
    
    if (aiKing && isThroneSquare(aiKing.position)) {
      score += 500 + (game.throneTurns[aiColor] * 200);
    }
    
    if (enemyKing && isThroneSquare(enemyKing.position)) {
      score -= 500 + (game.throneTurns[enemyColor] * 200);
    }

    // Mobility
    const aiMobility = this.countMobility(game, aiColor);
    const enemyMobility = this.countMobility(game, enemyColor);
    score += (aiMobility - enemyMobility) * 10;

    // War Cry bonus
    if (game.warCryActive[aiColor]) score += 100;
    if (game.warCryActive[enemyColor]) score -= 100;

    return score;
  }

  private getPieceValue(piece: Piece, row: number, col: number): number {
    let value = PIECE_VALUES[piece.type] || 0;
    
    let table: number[][] | null = null;
    switch (piece.type) {
      case 'pawn': table = PAWN_TABLE; break;
      case 'knight': table = KNIGHT_TABLE; break;
      case 'bishop': table = BISHOP_TABLE; break;
      case 'rook': table = ROOK_TABLE; break;
      case 'queen': table = QUEEN_TABLE; break;
      case 'king': table = KING_TABLE; break;
    }

    if (table) {
      const rowIndex = piece.color === 'white' ? row : 7 - row;
      value += table[rowIndex][col];
    }

    value += (piece.level - 1) * 50;
    return value;
  }

  private findKing(game: Game, color: PieceColor): Piece | null {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = game.board[row][col].piece;
        if (piece?.type === 'king' && piece.color === color) {
          return piece;
        }
      }
    }
    return null;
  }

  private countMobility(game: Game, color: PieceColor): number {
    let mobility = 0;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = game.board[row][col].piece;
        if (piece?.color === color) {
          mobility += getValidMoves(piece, game.board, game).length;
        }
      }
    }
    return mobility;
  }

  private shouldUseWarCry(game: Game, color: PieceColor): boolean {
    const king = this.findKing(game, color);
    if (!king || game.warCryUsed[color]) return false;

    const kingRow = king.position.row;
    const kingCol = king.position.col;

    // Check if king is near throne
    const thronePositions = [
      { row: 3, col: 3 }, { row: 3, col: 4 },
      { row: 4, col: 3 }, { row: 4, col: 4 },
    ];
    
    for (const throne of thronePositions) {
      const dist = Math.abs(kingRow - throne.row) + Math.abs(kingCol - throne.col);
      if (dist <= 2) return true;
    }

    // Count pieces near king
    let piecesNearKing = 0;
    for (let row = kingRow - 1; row <= kingRow + 1; row++) {
      for (let col = kingCol - 1; col <= kingCol + 1; col++) {
        if (row >= 0 && row < 8 && col >= 0 && col < 8) {
          const piece = game.board[row][col].piece;
          if (piece?.color === color && piece.type !== 'king') {
            piecesNearKing++;
          }
        }
      }
    }

    return piecesNearKing >= 2;
  }
}

// Singleton instance
export const aiEngine = new KingsAscentAI();

// Wrapper per compatibilità con codice esistente
export async function getAIMove(game: Game, _isFlipped: boolean, difficulty: Difficulty = 'optimus'): Promise<{ from: Position; to: Position } | null> {
  const result = await aiEngine.getBestMove(game, difficulty);
  if (!result) return null;
  return { from: result.from, to: result.to };
}

export function shouldUseWarCry(game: Game): boolean {
  return aiEngine['shouldUseWarCry'](game, game.currentPlayer);
}
