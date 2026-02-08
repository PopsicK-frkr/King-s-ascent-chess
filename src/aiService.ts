import type { Game, Position, Difficulty, Language } from './constants';
import { aiEngine } from './aiEngine';
import { getPhraseForMove, shouldUseWarCry } from './aiPhrases';
import { activateWarCry as applyWarCry } from './gameLogic';

export interface AIMove {
  from: Position;
  to: Position;
  commentary: string;
  evaluation: string;
  confidence: number;
  useWarCry: boolean;
}

export interface AIState {
  isThinking: boolean;
  commentary: string;
  personality: string;
  error: string | null;
}

// Mapping difficulty to display names
const DIFFICULTY_NAMES: Record<Difficulty, Record<Language, string>> = {
  insecure: {
    en: 'Insecure Apprentice',
    it: 'Apprendista Insicuro',
  },
  buddy: {
    en: 'Buddy',
    it: 'Buddy',
  },
  optimus: {
    en: 'Optimus Gambit',
    it: 'Optimus Gambit',
  },
  knowitall: {
    en: 'The Know-it-all',
    it: 'Il Saputello',
  },
};

/**
 * Get the best AI move using the custom chess engine
 * No external dependencies - works offline on any device
 */
export async function getAIMoveWithOllama(
  game: Game,
  difficulty: Difficulty,
  language: Language,
  _isFlipped: boolean
): Promise<AIMove | null> {
  const aiColor = game.currentPlayer;
  
  try {
    // Get best move from AI engine
    const result = await aiEngine.getBestMove(game, difficulty);
    
    if (!result) {
      return null;
    }
    
    // Generate commentary based on the move and personality
    const commentary = getPhraseForMove(
      game,
      difficulty,
      language,
      result.from,
      result.to,
      result.useWarCry
    );
    
    // Calculate confidence based on difficulty
    const confidenceMap: Record<Difficulty, number> = {
      insecure: 0.4 + Math.random() * 0.3,
      buddy: 0.6 + Math.random() * 0.25,
      optimus: 0.8 + Math.random() * 0.15,
      knowitall: 0.9 + Math.random() * 0.1,
    };
    
    // Calculate evaluation score
    const evaluation = result.score > 0 ? `+${(result.score / 100).toFixed(1)}` : (result.score / 100).toFixed(1);
    
    return {
      from: result.from,
      to: result.to,
      commentary,
      evaluation,
      confidence: confidenceMap[difficulty],
      useWarCry: result.useWarCry && !game.warCryUsed[aiColor],
    };
    
  } catch (error) {
    console.error('AI Service Error:', error);
    return null;
  }
}

/**
 * Check if AI system is available
 * Always returns true since we use built-in engine
 */
export async function checkOllamaConnection(): Promise<boolean> {
  // Always available - no external dependencies
  return true;
}

/**
 * Get list of available models
 * Returns empty array since we don't use external models
 */
export async function getInstalledModels(): Promise<string[]> {
  return [];
}

/**
 * Check if required model is installed
 * Always returns true
 */
export async function isRequiredModelInstalled(): Promise<boolean> {
  return true;
}

/**
 * Determine if AI should use War Cry
 * Uses the engine's decision
 */
export function shouldAIUseWarCry(
  game: Game,
  _difficulty: Difficulty,
  _commentary: string
): boolean {
  return shouldUseWarCry(game);
}

/**
 * Get AI personality name
 */
export function getAICommentary(
  _game: Game,
  difficulty: Difficulty,
  language: Language
): string {
  return DIFFICULTY_NAMES[difficulty][language];
}

/**
 * Apply War Cry effect
 */
export function activateWarCry(game: Game): Game {
  return applyWarCry(game);
}
