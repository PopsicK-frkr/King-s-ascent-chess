import type { Game, Position, PieceColor, Difficulty } from './constants';
import { BOARD_SIZE, THRONE_SQUARES } from './constants';
import { 
  getValidMoves, 
  makeMove, 
  activateQueenMotivation, 
  activateKingInvestiture,
  executeSwap
} from './gameLogic';

// --- Configuration ---

const PIECE_VALUES: Record<string, number> = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 20000,
};

// Heuristic Weights
const W_MATERIAL = 1.0;
const W_THRONE_POINTS = 500.0;
const W_L2_BONUS = 150.0;
const W_PRESSURE = 40.0;

// Depth & Mistake Settings
const AI_SETTINGS: Record<Difficulty, { depth: number; mistakeChance: number }> = {
  insecure: { depth: 1, mistakeChance: 0.5 },
  buddy: { depth: 2, mistakeChance: 0.3 },
  optimus: { depth: 3, mistakeChance: 0.1 },
  knowitall: { depth: 4, mistakeChance: 0.0 },
};

interface MoveResult {
  from?: Position;
  to?: Position;
  score: number;
  action?: 'move' | 'motivation' | 'investiture';
  targetId?: string;
  swapTarget?: Position;
  finalMoveTo?: Position;
}

export class KingsAscentAI {
  private lastYieldTime = 0;

  private async checkYield(): Promise<void> {
    if (Date.now() - this.lastYieldTime > 15) { 
      this.lastYieldTime = Date.now();
      await new Promise(r => setTimeout(r, 0));
    }
  }
  
  async getBestMove(game: Game, difficulty: Difficulty): Promise<MoveResult | null> {
    const settings = AI_SETTINGS[difficulty];
    const depth = settings.depth; 
    const color = game.currentPlayer;
    
    this.lastYieldTime = Date.now();

    const actions = this.getAllActions(game, color);
    
    if (actions.length === 0) return null;

    if (difficulty === 'insecure') {
      if (Math.random() < settings.mistakeChance) {
        return actions[Math.floor(Math.random() * actions.length)];
      }
    }

    let bestAction: MoveResult | null = null;
    let alpha = -Infinity;
    let beta = Infinity;

    for (const action of actions) {
      const nextState = this.simulateAction(game, action);
      const score = await this.minimax(nextState, depth - 1, alpha, beta, false, color);
      
      if (!bestAction || score > bestAction.score) {
        bestAction = { ...action, score };
      }
      
      alpha = Math.max(alpha, score);
      
      await this.checkYield();
    }

    return bestAction;
  }

  // --- Minimax Core ---

  private async minimax(
    game: Game, 
    depth: number, 
    alpha: number, 
    beta: number, 
    isMaximizing: boolean, 
    rootColor: PieceColor
  ): Promise<number> {
    
    await this.checkYield();

    if (depth === 0 || game.gameState !== 'playing') {
      return this.evaluate(game, rootColor);
    }

    const actions = this.getAllActions(game, game.currentPlayer);
    if (actions.length === 0) {
      return this.evaluate(game, rootColor);
    }

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (const action of actions) {
        const nextState = this.simulateAction(game, action);
        const evalScore = await this.minimax(nextState, depth - 1, alpha, beta, false, rootColor);
        maxEval = Math.max(maxEval, evalScore);
        alpha = Math.max(alpha, evalScore);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const action of actions) {
        const nextState = this.simulateAction(game, action);
        const evalScore = await this.minimax(nextState, depth - 1, alpha, beta, true, rootColor);
        minEval = Math.min(minEval, evalScore);
        beta = Math.min(beta, evalScore);
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  // --- Heuristic Evaluation ---

  private evaluate(game: Game, rootColor: PieceColor): number {
    const enemyColor = rootColor === 'white' ? 'black' : 'white';
    
    if (game.gameState === (rootColor === 'white' ? 'white-wins' : 'black-wins')) return 100000;
    if (game.gameState === (rootColor === 'white' ? 'black-wins' : 'white-wins')) return -100000;
    
    let score = 0;

    score += (this.calculateMaterial(game, rootColor) - this.calculateMaterial(game, enemyColor)) * W_MATERIAL;

    const myPT = rootColor === 'white' ? game.thronePoints.white : game.thronePoints.black;
    const enemyPT = enemyColor === 'white' ? game.thronePoints.white : game.thronePoints.black;
    score += (myPT - enemyPT) * W_THRONE_POINTS;

    const myL2 = rootColor === 'white' ? game.l2SlotsUsed.white : game.l2SlotsUsed.black;
    const enemyL2 = enemyColor === 'white' ? game.l2SlotsUsed.white : game.l2SlotsUsed.black;
    score += (myL2 - enemyL2) * W_L2_BONUS;

    const pressure = this.calculateThronePressureBalance(game, rootColor);
    score += pressure * W_PRESSURE;

    return score;
  }

  private calculateMaterial(game: Game, color: PieceColor): number {
    let sum = 0;
    for (let r=0; r<BOARD_SIZE; r++) {
      for (let c=0; c<BOARD_SIZE; c++) {
        const p = game.board[r][c].piece;
        if (p && p.color === color) {
          sum += PIECE_VALUES[p.type] || 0;
        }
      }
    }
    return sum;
  }

  private calculateThronePressureBalance(game: Game, color: PieceColor): number {
    let myPressure = 0;
    let enemyPressure = 0;
    
    for (const tSq of THRONE_SQUARES) {
      const square = game.board[tSq.row][tSq.col];
      if (color === 'white') {
        myPressure += square.pressure.white;
        enemyPressure += square.pressure.black;
      } else {
        myPressure += square.pressure.black;
        enemyPressure += square.pressure.white;
      }
    }
    
    return myPressure - enemyPressure;
  }

  // --- Simulation & Action Generation ---

  private getAllActions(game: Game, color: PieceColor): MoveResult[] {
    const actions: MoveResult[] = [];

    // 1. Standard Moves
    for (let r=0; r<BOARD_SIZE; r++) {
      for (let c=0; c<BOARD_SIZE; c++) {
        const p = game.board[r][c].piece;
        if (p && p.color === color) {
           const moves = getValidMoves(p, game);
           for (const m of moves) {
             actions.push({ from: p.position, to: m, score: 0, action: 'move' });
           }
        }
      }
    }

    // SPECIAL ABILITIES DISABLED FOR AI TO PREVENT LOOPS AND COMPLEXITY
    // Until a robust multi-step move planner is implemented.
    /*
    // 2. King's Investiture
    if (!game.kingInvestitureUsed[color]) {
      // ... (Implementation commented out)
    }

    // 3. Queen's Motivation
    if (!game.queenMotivationUsed[color]) {
       // ... (Implementation commented out)
    }
    */

    return actions;
  }

  private simulateAction(game: Game, action: MoveResult): Game {
    if (action.action === 'move' && action.from && action.to) {
      return makeMove(game, action.from, action.to);
    } 
    else if (action.action === 'investiture' && action.targetId) {
      return activateKingInvestiture(game, action.targetId);
    }
    else if (action.action === 'motivation' && action.from && action.swapTarget) {
      let nextGame = activateQueenMotivation(game);
      nextGame = executeSwap(nextGame, action.from, action.swapTarget);
      return nextGame; 
    }
    return game;
  }

}

export const aiEngine = new KingsAscentAI();

export async function getAIMove(game: Game, _isFlipped: boolean, difficulty: Difficulty = 'optimus'): Promise<MoveResult | null> {
  return await aiEngine.getBestMove(game, difficulty);
}
