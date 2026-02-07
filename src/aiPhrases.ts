import type { Difficulty, Language, Position, Game } from './constants';
import { isThroneSquare } from './gameLogic';

type GamePhase = 'opening' | 'middlegame' | 'endgame';
type MoveType = 'capture' | 'throne' | 'warcry' | 'check' | 'normal' | 'mistake';

interface PhraseCategory {
  opening: string[];
  capture: string[];
  throne: string[];
  warcry: string[];
  check: string[];
  normal: string[];
  mistake: string[];
  win: string[];
  loss: string[];
}

type PhraseLibrary = Record<Difficulty, Record<Language, PhraseCategory>>;

const PHRASES: PhraseLibrary = {
  insecure: {
    en: {
      opening: [
        "Oh no, where do I start?",
        "This looks hard...",
        "Please be gentle!",
        "I'm not ready!",
        "So many pieces!",
      ],
      capture: [
        "Sorry! Did I take that?",
        "Oops, my bad!",
        "I didn't mean to!",
        "Was that okay?",
        "Eek!",
      ],
      throne: [
        "Is this safe?",
        "The throne? Really?",
        "I'm scared...",
        "Okay, I'll try!",
        "Hope this works!",
      ],
      warcry: [
        "Charge? Okay...",
        "If you say so!",
        "Here we go!",
        "Ahh!",
        "Now what?",
      ],
      check: [
        "Help!",
        "Eek!",
        "That's not good!",
        "What do I do?",
        "Panic!",
      ],
      normal: [
        "Hmm...",
        "Let me think...",
        "Is this right?",
        "Maybe here?",
        "I hope so!",
      ],
      mistake: [
        "Oh no!",
        "That was bad!",
        "Sorry!",
        "My mistake!",
        "Oopsie!",
      ],
      win: [
        "I won? Really?",
        "Did I do that?",
        "Wow, lucky me!",
        "Thanks for letting me win!",
        "Yay!",
      ],
      loss: [
        "I knew I'd lose...",
        "You're too good!",
        "I tried my best!",
        "Next time!",
        "Good game!",
      ],
    },
    it: {
      opening: [
        "Oh no, da dove inizio?",
        "Sembra difficile...",
        "Sii gentile per favore!",
        "Non sono pronto!",
        "Così tanti pezzi!",
      ],
      capture: [
        "Scusa! L'ho preso?",
        "Ops, colpa mia!",
        "Non volevo!",
        "Andava bene?",
        "Uh oh!",
      ],
      throne: [
        "È sicuro?",
        "Il trono? Davvero?",
        "Ho paura...",
        "Ok, provo!",
        "Spero funzioni!",
      ],
      warcry: [
        "Carica? Ok...",
        "Se lo dici tu!",
        "Si parte!",
        "Ahh!",
        "E ora?",
      ],
      check: [
        "Aiuto!",
        "Uh oh!",
        "Non va bene!",
        "Cosa faccio?",
        "Panico!",
      ],
      normal: [
        "Hmm...",
        "Ci penso...",
        "È giusto?",
        "Forse qui?",
        "Spero di sì!",
      ],
      mistake: [
        "Oh no!",
        "Che errore!",
        "Scusa!",
        "Colpa mia!",
        "Ops!",
      ],
      win: [
        "Ho vinto? Davvero?",
        "L'ho fatto io?",
        "Wow, che fortuna!",
        "Grazie per avermi fatto vincere!",
        "Evviva!",
      ],
      loss: [
        "Sapevo che avrei perso...",
        "Sei troppo forte!",
        "Ho fatto del mio meglio!",
        "La prossima volta!",
        "Bella partita!",
      ],
    },
  },
  buddy: {
    en: {
      opening: [
        "Let's have fun!",
        "Game on, friend!",
        "Ready to play?",
        "This will be epic!",
        "May the best win!",
      ],
      capture: [
        "Gotcha!",
        "Nice piece you had!",
        "Yoink!",
        "Mine now!",
        "Thanks for the gift!",
      ],
      throne: [
        "Taking the crown!",
        "Royal move!",
        "King of the hill!",
        "All hail!",
        "Throne acquired!",
      ],
      warcry: [
        "For glory!",
        "Charge!",
        "To battle!",
        "War cry!",
        "Attack!",
      ],
      check: [
        "Check, buddy!",
        "Look out!",
        "Incoming!",
        "Heads up!",
        "Duck!",
      ],
      normal: [
        "Hmm, what next?",
        "Let me see...",
        "Thinking...",
        "What would you do?",
        "Interesting...",
      ],
      mistake: [
        "My bad!",
        "Oops!",
        "That didn't work!",
        "Learning moment!",
        "I'll recover!",
      ],
      win: [
        "Good game, friend!",
        "You played well!",
        "Victory!",
        "GG!",
        "Rematch?",
      ],
      loss: [
        "Good game!",
        "You got me!",
        "Well played!",
        "Next time!",
        "That was fun!",
      ],
    },
    it: {
      opening: [
        "Divertiamoci!",
        "Si gioca, amico!",
        "Pronto?",
        "Sarà epico!",
        "Che vinca il migliore!",
      ],
      capture: [
        "Preso!",
        "Bel pezzo che avevi!",
        "Mio ora!",
        "Grazie del regalo!",
        "Ops, è mio!",
      ],
      throne: [
        "Prendo la corona!",
        "Mossa reale!",
        "Re della collina!",
        "Evviva il re!",
        "Trono conquistato!",
      ],
      warcry: [
        "Per la gloria!",
        "Carica!",
        "In battaglia!",
        "Grido di guerra!",
        "Attacco!",
      ],
      check: [
        "Scacco, amico!",
        "Attenzione!",
        "Arrivo!",
        "Guarda!",
        "Occhio!",
      ],
      normal: [
        "Hmm, e ora?",
        "Vediamo...",
        "Ci penso...",
        "Cosa faresti tu?",
        "Interessante...",
      ],
      mistake: [
        "Colpa mia!",
        "Ops!",
        "Non ha funzionato!",
        "Momento di apprendimento!",
        "Mi riprendo!",
      ],
      win: [
        "Bella partita, amico!",
        "Hai giocato bene!",
        "Vittoria!",
        "GG!",
        "Rivincita?",
      ],
      loss: [
        "Bella partita!",
        "Mi hai beccato!",
        "Ben giocato!",
        "La prossima!",
        "È stato divertente!",
      ],
    },
  },
  optimus: {
    en: {
      opening: [
        "Analyzing board...",
        "Calculating...",
        "Optimal strategy engaged.",
        "Processing...",
        "System ready.",
      ],
      capture: [
        "Target eliminated.",
        "Piece acquired.",
        "Material advantage.",
        "Efficiency maximized.",
        "Tactical gain.",
      ],
      throne: [
        "Throne secured.",
        "Strategic position obtained.",
        "Control established.",
        "Critical point captured.",
        "Victory probability increased.",
      ],
      warcry: [
        "Offensive protocol activated.",
        "Combat mode engaged.",
        "Tactical advantage utilized.",
        "Special ability deployed.",
        "Power maximized.",
      ],
      check: [
        "Threat detected.",
        "Defensive calculation required.",
        "Risk assessment needed.",
        "Counter-measure analysis.",
        "Safety protocol initiated.",
      ],
      normal: [
        "Computing...",
        "Evaluating...",
        "Processing position...",
        "Analysis complete.",
        "Executing move.",
      ],
      mistake: [
        "Error detected.",
        "Recalculating...",
        "Suboptimal move.",
        "Compensating...",
        "Corrective action.",
      ],
      win: [
        "Victory achieved.",
        "Optimal outcome.",
        "Efficiency 100%.",
        "Mission complete.",
        "Success confirmed.",
      ],
      loss: [
        "Defeat accepted.",
        "Analysis required.",
        "Learning algorithm updating...",
        "Suboptimal outcome.",
        "Recalibration needed.",
      ],
    },
    it: {
      opening: [
        "Analizzo la scacchiera...",
        "Calcolo in corso...",
        "Strategia ottimale attivata.",
        "Processo...",
        "Sistema pronto.",
      ],
      capture: [
        "Bersaglio eliminato.",
        "Pezzo acquisito.",
        "Vantaggio materiale.",
        "Efficienza massimizzata.",
        "Guadagno tattico.",
      ],
      throne: [
        "Trono assicurato.",
        "Posizione strategica ottenuta.",
        "Controllo stabilito.",
        "Punto critico catturato.",
        "Probabilità vittoria aumentata.",
      ],
      warcry: [
        "Protocollo offensivo attivato.",
        "Modalità combattimento.",
        "Vantaggio tattico utilizzato.",
        "Abilità speciale usata.",
        "Potenza massimizzata.",
      ],
      check: [
        "Minaccia rilevata.",
        "Calcolo difensivo richiesto.",
        "Valutazione rischio necessaria.",
        "Analisi contromisure.",
        "Protocollo sicurezza avviato.",
      ],
      normal: [
        "Calcolo...",
        "Valutazione...",
        "Processo posizione...",
        "Analisi completa.",
        "Esecuzione mossa.",
      ],
      mistake: [
        "Errore rilevato.",
        "Ricalcolo...",
        "Mossa subottimale.",
        "Compensazione...",
        "Azione correttiva.",
      ],
      win: [
        "Vittoria ottenuta.",
        "Risultato ottimale.",
        "Efficienza 100%.",
        "Missione completata.",
        "Successo confermato.",
      ],
      loss: [
        "Sconfitta accettata.",
        "Analisi richiesta.",
        "Aggiornamento algoritmo...",
        "Risultato subottimale.",
        "Ricalibrazione necessaria.",
      ],
    },
  },
  knowitall: {
    en: {
      opening: [
        "This will be easy.",
        "I've seen this before.",
        "Predictable opening.",
        "Amateur mistake incoming.",
        "Watch and learn.",
      ],
      capture: [
        "Obviously.",
        "Too easy.",
        "You left it open!",
        "Basic tactics.",
        "Expected.",
      ],
      throne: [
        "Mine now.",
        "You can't stop this.",
        "Strategic genius.",
        "Checkmate soon.",
        "Dominating.",
      ],
      warcry: [
        "Overkill, but fine.",
        "Finishing move!",
        "Total domination!",
        "Crushing victory!",
        "No escape!",
      ],
      check: [
        "You're in trouble!",
        "Panic yet?",
        "No good moves!",
        "Cornered!",
        "Resign now!",
      ],
      normal: [
        "Obviously...",
        "The only move.",
        "Predictable.",
        "Standard play.",
        "Elementary.",
      ],
      mistake: [
        "That was dumb.",
        "You got lucky!",
        "Miscalculated!",
        "Not my best...",
        "Whatever.",
      ],
      win: [
        "As expected.",
        "Too easy!",
        "Learn from this!",
        "Victory was inevitable.",
        "Outplayed!",
      ],
      loss: [
        "You got lucky!",
        "Beginner's luck!",
        "I wasn't trying!",
        "Rematch! Now!",
        "Impossible!",
      ],
    },
    it: {
      opening: [
        "Sarà facile.",
        "L'ho già visto.",
        "Apertura prevedibile.",
        "Errore da dilettante in arrivo.",
        "Guarda e impara.",
      ],
      capture: [
        "Ovvio.",
        "Troppo facile.",
        "L'hai lasciato libero!",
        "Tattiche base.",
        "Previsto.",
      ],
      throne: [
        "Mio ora.",
        "Non puoi fermarmi.",
        "Genio strategico.",
        "Scacco matto presto.",
        "Dominando.",
      ],
      warcry: [
        "Eccessivo, ma ok.",
        "Mossa finale!",
        "Dominazione totale!",
        "Vittoria schiacciante!",
        "Nessuna via di fuga!",
      ],
      check: [
        "Sei nei guai!",
        "Già in panico?",
        "Nessuna buona mossa!",
        "Intrappolato!",
        "Arrenditi ora!",
      ],
      normal: [
        "Ovviamente...",
        "L'unica mossa.",
        "Prevedibile.",
        "Gioco standard.",
        "Elementare.",
      ],
      mistake: [
        "Che stupidaggine.",
        "Sei stato fortunato!",
        "Errore di calcolo!",
        "Non la mia migliore...",
        "Va beh.",
      ],
      win: [
        "Come previsto.",
        "Troppo facile!",
        "Impara da questo!",
        "Vittoria inevitabile.",
        "Schiaffeggiato!",
      ],
      loss: [
        "Sei stato fortunato!",
        "Fortuna del principiante!",
        "Non ci stavo provando!",
        "Rivincita! Subito!",
        "Impossibile!",
      ],
    },
  },
};

// Helper function to determine game phase
function getGamePhase(game: Game): GamePhase {
  const totalPieces = game.board.flat().filter(s => s.piece !== null).length;
  if (totalPieces > 24) return 'opening';
  if (totalPieces > 12) return 'middlegame';
  return 'endgame';
}

// Helper function to determine move type
function getMoveType(game: Game, from: Position, to: Position): MoveType {
  const piece = game.board[from.row][from.col].piece;
  const target = game.board[to.row][to.col].piece;
  
  if (!piece) return 'normal';
  
  // Check if capture
  if (target) {
    if (target.type === 'king') return 'check';
    return 'capture';
  }
  
  // Check if throne move
  if (piece.type === 'king' && isThroneSquare(to)) {
    return 'throne';
  }
  
  return 'normal';
}



export function getRandomPhrase(
  difficulty: Difficulty,
  language: Language,
  moveType: MoveType,
  _gamePhase: GamePhase
): string {
  const phrases = PHRASES[difficulty][language];
  const phraseList = phrases[moveType] || phrases.normal;
  
  return phraseList[Math.floor(Math.random() * phraseList.length)];
}

export function getPhraseForMove(
  game: Game,
  difficulty: Difficulty,
  language: Language,
  from: Position,
  to: Position,
  useWarCry: boolean
): string {
  const gamePhase = getGamePhase(game);
  const moveType = getMoveType(game, from, to);
  
  // Override move type for special situations
  if (useWarCry) {
    return getRandomPhrase(difficulty, language, 'warcry', gamePhase);
  }
  
  return getRandomPhrase(difficulty, language, moveType, gamePhase);
}

export function getWinPhrase(difficulty: Difficulty, language: Language): string {
  const phrases = PHRASES[difficulty][language].win;
  return phrases[Math.floor(Math.random() * phrases.length)];
}

export function getLossPhrase(difficulty: Difficulty, language: Language): string {
  const phrases = PHRASES[difficulty][language].loss;
  return phrases[Math.floor(Math.random() * phrases.length)];
}

// Simple War Cry decision based on game state
export function shouldUseWarCry(game: Game): boolean {
  const aiColor = game.currentPlayer;
  if (game.warCryUsed[aiColor]) return false;
  
  // Count pieces near king
  const king = game.board.flat().find(s => s.piece?.type === 'king' && s.piece.color === aiColor)?.piece;
  if (!king) return false;
  
  let piecesNearKing = 0;
  for (let row = king.position.row - 1; row <= king.position.row + 1; row++) {
    for (let col = king.position.col - 1; col <= king.position.col + 1; col++) {
      if (row >= 0 && row < 8 && col >= 0 && col < 8) {
        const piece = game.board[row][col].piece;
        if (piece && piece.color === aiColor && piece.type !== 'king') {
          piecesNearKing++;
        }
      }
    }
  }
  
  // Use War Cry if king is near throne or has support
  if (isThroneSquare(king.position)) return true;
  if (piecesNearKing >= 2) return true;
  
  return false;
}
