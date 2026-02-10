import type { Game, Position, Difficulty, Language } from './constants';
import { aiEngine } from './aiEngine';

export interface AIMove {
  from?: Position;
  to?: Position;
  action?: 'move' | 'motivation' | 'investiture';
  targetId?: string;
  swapTarget?: Position;
  commentary: string;
  evaluation: string;
  confidence: number;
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
  _language: Language,
  _isFlipped: boolean
): Promise<AIMove | null> {
  try {
    // Get best move from AI engine
    const result = await aiEngine.getBestMove(game, difficulty);
    
    if (!result) {
      return null;
    }
    
    // Generate commentary based on the move and personality
    // Note: getPhraseForMove might need update or we pass undefined for now if action is special
    const commentary = "Thinking..."; // Placeholder until aiPhrases is updated
    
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
      action: result.action,
      targetId: result.targetId,
      swapTarget: result.swapTarget,
      commentary,
      evaluation,
      confidence: confidenceMap[difficulty],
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
  return true;
}

export async function getInstalledModels(): Promise<string[]> {
  return [];
}

export async function isRequiredModelInstalled(): Promise<boolean> {
  return true;
}

export function getAICommentary(
  _game: Game,
  difficulty: Difficulty,
  language: Language
): string {
  return DIFFICULTY_NAMES[difficulty][language];
}
