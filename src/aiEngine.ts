import type { Game, Piece, Position, PieceColor, Difficulty, Square } from './constants';
import { BOARD_SIZE, THRONE_SQUARES } from './constants';
import { getValidMoves, getPieceAt, countThroneSquaresControlledByQueen, isValidPosition } from './gameLogic';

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

// Helper function to yield to main thread every N iterations
let iterationCount = 0;
const YIELD_INTERVAL = 100; // Yield every 100 iterations

async function yieldToMain(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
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
    
    // Reset iteration counter at start of each move calculation
    iterationCount = 0;
    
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
      const score = await this.minimax(testGame, depth - 1, -Infinity, Infinity, false, color);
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
    
    newGame.board[from.row][from.col].piece = null;
    piece.position = { ...to };
    piece.hasMoved = true;
    
    if (captured) {
      if (captured.type === 'king') {
        newGame.gameState = piece.color === 'white' ? 'white-wins' : 'black-wins';
      }
    }
    
    newGame.board[to.row][to.col].piece = piece;
    
    const whiteQueenBonus = countThroneSquaresControlledByQueen(newGame.board, 'white');
    const blackQueenBonus = countThroneSquaresControlledByQueen(newGame.board, 'black');
    
    newGame.throneControlledSquares.white = this.countThroneControlSimple(newGame.board, 'white') + whiteQueenBonus;
    newGame.throneControlledSquares.black = this.countThroneControlSimple(newGame.board, 'black') + blackQueenBonus;
    
    newGame.currentPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
    
    const previousPlayer = newGame.currentPlayer === 'white' ? 'black' : 'white';
    
    // Reset War Cry if it's now the same player's turn who activated it
    if (newGame.warCryTurn === newGame.currentPlayer) {
      newGame.warCryActive = false;
      newGame.warCryTurn = undefined;
    }
    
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
    
    return newGame;
  }

  private async minimax(
    game: Game,
    depth: number,
    alpha: number,
    beta: number,
    isMaximizing: boolean,
    aiColor: PieceColor
  ): Promise<number> {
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
        iterationCount++;
        if (iterationCount % YIELD_INTERVAL === 0) {
          await yieldToMain();
        }
        
        const newGame = this.simulateMove(game, move.from, move.to);
        const eval_ = await this.minimax(newGame, depth - 1, alpha, beta, false, aiColor);
        maxEval = Math.max(maxEval, eval_);
        alpha = Math.max(alpha, eval_);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const move of allMoves) {
        iterationCount++;
        if (iterationCount % YIELD_INTERVAL === 0) {
          await yieldToMain();
        }
        
        const newGame = this.simulateMove(game, move.from, move.to);
        const eval_ = await this.minimax(newGame, depth - 1, alpha, beta, true, aiColor);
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
    score += game.throneControlledSquares[aiColor] * 150;
    score += game.throneConsecutiveTurns[aiColor] * 300;
    score += game.throneCounters[aiColor] * 100;
    score += countThroneSquaresControlledByQueen(game.board, aiColor) * 150;
    
    score -= game.throneControlledSquares[enemyColor] * 150;
    score -= game.throneConsecutiveTurns[enemyColor] * 300;
    score -= game.throneCounters[enemyColor] * 100;
    score -= countThroneSquaresControlledByQueen(game.board, enemyColor) * 150;

    // Mobility
    const aiMobility = this.countMobility(game, aiColor);
    const enemyMobility = this.countMobility(game, enemyColor);
    score += (aiMobility - enemyMobility) * 10;

    // War Cry bonus
    if (game.warCryActive && game.warCryTurn === aiColor) score += 100;
    if (game.warCryActive && game.warCryTurn === enemyColor) score -= 100;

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

    // TACTICAL EVALUATION - Score War Cry value
    let warCryScore = 0;
    
    // 1. King in immediate danger? War Cry can save it! (+100)
    if (this.isKingThreatened(game.board, king)) {
      warCryScore += 100;
    }
    
    // 2. Can we capture high-value enemy piece? (+50 per queen, +30 per rook)
    const adjacentPieces = this.getAdjacentPieces(game.board, king);
    for (const adjPiece of adjacentPieces) {
      // Check what this piece can capture after potential swap
      const movesAfterSwap = getValidMoves(adjPiece, game.board, game);
      for (const move of movesAfterSwap) {
        const target = game.board[move.row][move.col].piece;
        if (target && target.color !== color) {
          if (target.type === 'queen') warCryScore += 50;
          if (target.type === 'rook') warCryScore += 30;
          if (target.type === 'bishop' || target.type === 'knight') warCryScore += 20;
        }
      }
    }
    
    // 3. Can we control throne? (+40)
    const thronePositions = [
      { row: 3, col: 3 }, { row: 3, col: 4 },
      { row: 4, col: 3 }, { row: 4, col: 4 },
    ];
    
    for (const throne of thronePositions) {
      const dist = Math.abs(kingRow - throne.row) + Math.abs(kingCol - throne.col);
      if (dist <= 2) {
        warCryScore += 40;
        break;
      }
    }
    
    // 4. Can we position pieces to threaten enemy king? (+60)
    const enemyColor = color === 'white' ? 'black' : 'white';
    const enemyKing = this.findKing(game, enemyColor);
    if (enemyKing) {
      for (const adjPiece of adjacentPieces) {
        const swapTargets = this.getPiecesWithinDistance(game.board, adjPiece.position, 1, color);
        for (const swapTarget of swapTargets) {
          // Simulate swap and check if we can threaten enemy king
          const enemyKingDist = Math.abs(swapTarget.position.row - enemyKing.position.row) + 
                                Math.abs(swapTarget.position.col - enemyKing.position.col);
          if (enemyKingDist <= 2) {
            warCryScore += 60;
          }
        }
      }
    }
    
    // 5. Material advantage? Be more aggressive (+20)
    const materialDiff = this.calculateMaterialDifference(game.board, color);
    if (materialDiff > 3) {
      warCryScore += 20;
    }
    
    // Use War Cry if score >= 60 (high tactical value)
    return warCryScore >= 60;
  }
  
  private isKingThreatened(board: Square[][], king: Piece): boolean {
    const kingPos = king.position;
    const enemyColor = king.color === 'white' ? 'black' : 'white';
    
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col].piece;
        if (piece && piece.color === enemyColor) {
          const moves = getValidMoves(piece, board, {
            board,
            currentPlayer: enemyColor,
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
            mode: 'pvp',
            playerRole: 'white',
            isBoardFlipped: false,
            isThinking: false,
            lastMove: null,
            difficulty: 'insecure',
            language: 'en',
            aiCommentary: ''
          });
          if (moves.some(m => m.row === kingPos.row && m.col === kingPos.col)) {
            return true;
          }
        }
      }
    }
    return false;
  }
  
  private getAdjacentPieces(board: Square[][], king: Piece): Piece[] {
    const pieces: Piece[] = [];
    const kingRow = king.position.row;
    const kingCol = king.position.col;
    
    for (let row = kingRow - 1; row <= kingRow + 1; row++) {
      for (let col = kingCol - 1; col <= kingCol + 1; col++) {
        if (row >= 0 && row < 8 && col >= 0 && col < 8) {
          const piece = board[row][col].piece;
          if (piece && piece.color === king.color && piece.type !== 'king') {
            pieces.push(piece);
          }
        }
      }
    }
    return pieces;
  }
  
  private getPiecesWithinDistance(board: Square[][], pos: Position, distance: number, color: PieceColor): Piece[] {
    const pieces: Piece[] = [];
    for (let row = pos.row - distance; row <= pos.row + distance; row++) {
      for (let col = pos.col - distance; col <= pos.col + distance; col++) {
        if (row >= 0 && row < 8 && col >= 0 && col < 8) {
          const piece = board[row][col].piece;
          if (piece && piece.color === color) {
            pieces.push(piece);
          }
        }
      }
    }
    return pieces;
  }
  
  private calculateMaterialDifference(board: Square[][], color: PieceColor): number {
    const values: Record<string, number> = {
      pawn: 1,
      knight: 3,
      bishop: 3,
      rook: 5,
      queen: 9,
      king: 0
    };
    
    let myMaterial = 0;
    let enemyMaterial = 0;
    
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col].piece;
        if (piece) {
          const value = values[piece.type];
          if (piece.color === color) {
            myMaterial += value;
          } else {
            enemyMaterial += value;
          }
        }
      }
    }
    
    return myMaterial - enemyMaterial;
  }
  
  private countThroneControlSimple(board: Square[][], color: PieceColor): number {
    let controlled = 0;
    
    for (const thronePos of THRONE_SQUARES) {
      const piece = getPieceAt(board, thronePos);
      if (piece && piece.color === color) {
        controlled++;
      } else {
        const whiteThreat = this.isSquareThreatened(board, thronePos, 'white');
        const blackThreat = this.isSquareThreatened(board, thronePos, 'black');
        
        if (color === 'white' && whiteThreat && !blackThreat) {
          controlled++;
        } else if (color === 'black' && blackThreat && !whiteThreat) {
          controlled++;
        }
      }
    }
    
    return controlled;
  }
  
  private isSquareThreatened(board: Square[][], pos: Position, byColor: PieceColor): boolean {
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
          if (piece.color !== byColor) {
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
      if (piece && piece.color !== byColor && piece.type === 'knight') {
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
      if (piece && piece.color !== byColor && piece.type === 'pawn') {
        return true;
      }
    }
    
    return false;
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
