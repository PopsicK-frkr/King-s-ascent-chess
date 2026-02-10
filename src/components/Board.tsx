import { useState, useCallback, useEffect, useRef } from 'react';
import type { Position, GameMode, Difficulty, Language } from '../constants';
import Square from './Square';
import CoinFlip from './CoinFlip';
import { 
  initializeGame, 
  getValidMoves, 
  makeMove, 
  isSamePosition, 
  isThroneSquare, 
  unflipPosition,
  activateQueenMotivation,
  activateKingInvestiture,
  executeSwap
} from '../gameLogic';
import { getAIMoveWithOllama } from '../aiService';
import { UI_TEXT, getDifficultyLabel, DIFFICULTIES, LANGUAGES } from '../i18n';
import { BOARD_THEMES, getDefaultTheme, type BoardTheme } from '../boardThemes';
import './Board.css';

type Screen = 'menu' | 'pve-difficulty' | 'eve-difficulty' | 'coinflip' | 'game';

const getAIAvatar = (difficulty: Difficulty): string => {
  switch (difficulty) {
    case 'insecure': return '😰';
    case 'buddy': return '😎';
    case 'optimus': return '🤖';
    case 'knowitall': return '😏';
    default: return '🤖';
  }
};

function Board() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [lastGameMode, setLastGameMode] = useState<GameMode>('pvp');
  const [, setGameMode] = useState<GameMode>('pvp');
  const [game, setGame] = useState(() => initializeGame());
  const [language, setLanguage] = useState<Language>('en');
  const [difficulty, setDifficulty] = useState<Difficulty>('insecure');
  const [difficultyWhite, setDifficultyWhite] = useState<Difficulty>('insecure');
  const [difficultyBlack, setDifficultyBlack] = useState<Difficulty>('optimus');
  const [showGameInfo, setShowGameInfo] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(getDefaultTheme());
  const [victoryOverlayClosed, setVictoryOverlayClosed] = useState(false);
  const [whiteCommentary, setWhiteCommentary] = useState<string>('');
  const [blackCommentary, setBlackCommentary] = useState<string>('');
  const [isReplayMode, setIsReplayMode] = useState(false);
  const [replayMoveIndex, setReplayMoveIndex] = useState(0);
  const [isReplaying, setIsReplaying] = useState(false);
  
  // State for menu inline rules tab
  const [infoSubTab, setInfoSubTab] = useState<'rules' | 'legend'>('rules');

  const replayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = UI_TEXT[language];

  useEffect(() => {
    return () => {
      if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
      if (replayTimeoutRef.current) clearTimeout(replayTimeoutRef.current);
    };
  }, []);

  // Auto-play effect
  useEffect(() => {
    let interval: any;
    if (isReplaying) {
      interval = setInterval(() => {
        setReplayMoveIndex(prev => {
          if (prev < game.moveHistory.length - 1) {
            return prev + 1;
          } else {
            setIsReplaying(false);
            return prev;
          }
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isReplaying, game.moveHistory.length]);

  // AI Logic
  useEffect(() => {
    if (game.gameState !== 'playing') return;
    
    const isAITurn = 
      (game.mode === 'pve' && game.playerRole !== 'spectator' && game.currentPlayer !== game.playerRole) ||
      (game.mode === 'eve');
    
    if (isAITurn && !game.isThinking) {
      setGame(prev => ({ ...prev, isThinking: true }));
      if (game.currentPlayer === 'white') setWhiteCommentary('');
      else setBlackCommentary('');
      
      const currentDifficulty = game.mode === 'eve' 
        ? (game.currentPlayer === 'white' ? difficultyWhite : difficultyBlack)
        : difficulty;
      
      const baseDelay = 800 + Math.random() * 1200;
      const extraAIDelay = game.mode === 'eve' ? 500 : 0;
      const totalDelay = baseDelay + extraAIDelay;
      
      aiTimeoutRef.current = setTimeout(() => {
        getAIMoveWithOllama(game, currentDifficulty, language, game.isBoardFlipped).then((result) => {
          if (result) {
            setGame(prevGame => {
                let nextGame = prevGame;
                
                if (result.action === 'investiture' && result.targetId) {
                    nextGame = activateKingInvestiture(nextGame, result.targetId);
                } else if (result.action === 'motivation' && result.from && result.swapTarget) {
                    nextGame = activateQueenMotivation(nextGame);
                    nextGame = executeSwap(nextGame, result.from, result.swapTarget);
                } else if (result.from && result.to) {
                    nextGame = makeMove(nextGame, result.from, result.to);
                }
                
                const commentaryToSet = result.commentary;
                if (result.commentary) {
                    if (prevGame.currentPlayer === 'white') setWhiteCommentary(commentaryToSet || '');
                    else setBlackCommentary(commentaryToSet || '');
                }

                return { ...nextGame, isThinking: false };
            });
          } else {
            setGame(prev => ({ ...prev, isThinking: false }));
          }
        }).catch((error) => {
          console.error('AI move error:', error);
          setGame(prev => ({ ...prev, isThinking: false }));
        });
      }, totalDelay);
    }
  }, [game, difficulty, difficultyWhite, difficultyBlack, language]);

  const startGame = useCallback((mode: GameMode) => {
    setVictoryOverlayClosed(false);
    setGameMode(mode);
    setLastGameMode(mode);
    if (mode === 'pve') {
      setScreen('pve-difficulty');
    } else if (mode === 'eve') {
      setScreen('eve-difficulty');
    } else {
      const newGame = initializeGame();
      newGame.mode = mode;
      newGame.playerRole = 'white';
      newGame.language = language;
      setGame(newGame);
      setScreen('game');
    }
  }, [language]);

  const startPvE = useCallback(() => {
    setVictoryOverlayClosed(false);
    setGameMode('pve');
    setLastGameMode('pve');
    setScreen('coinflip');
  }, []);

  const startEvE = useCallback(() => {
    setVictoryOverlayClosed(false);
    setGameMode('eve');
    setLastGameMode('eve');
    const newGame = initializeGame();
    newGame.mode = 'eve';
    newGame.playerRole = 'spectator';
    newGame.language = language;
    setGame(newGame);
    setScreen('game');
  }, [language]);

  const restartGame = useCallback(() => {
    setVictoryOverlayClosed(false);
    setIsReplayMode(false);
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    setWhiteCommentary('');
    setBlackCommentary('');
    
    if (lastGameMode === 'pve') {
      setScreen('pve-difficulty');
    } else if (lastGameMode === 'eve') {
      setScreen('eve-difficulty');
    } else {
      const newGame = initializeGame();
      newGame.mode = lastGameMode;
      newGame.playerRole = 'white';
      newGame.language = language;
      setGame(newGame);
      setScreen('game');
    }
  }, [lastGameMode, language]);

  const handleCoinFlipComplete = useCallback((result: 'heads' | 'tails') => {
    const newGame = initializeGame();
    newGame.mode = 'pve';
    newGame.difficulty = difficulty;
    newGame.language = language;
    
    if (result === 'heads') {
      newGame.playerRole = 'white';
      newGame.isBoardFlipped = false;
    } else {
      newGame.playerRole = 'black';
      newGame.isBoardFlipped = true;
    }
    
    setGame(newGame);
    setScreen('game');
  }, [difficulty, language]);

  const handleSquareClick = useCallback((row: number, col: number) => {
    if (game.gameState !== 'playing') return;
    if (game.mode === 'pve' && game.currentPlayer !== game.playerRole) return;
    if (game.mode === 'eve') return;
    
    const actualPosition: Position = game.isBoardFlipped 
      ? unflipPosition({ row, col }, true)
      : { row, col };
    
    const piece = game.board[actualPosition.row][actualPosition.col].piece;

    if (game.selectedPiece) {
      const validMove = game.validMoves.find(move => isSamePosition(move, actualPosition));
      
      if (validMove) {
        const targetSquare = game.board[actualPosition.row][actualPosition.col];
        if (game.isMotivationActive && targetSquare.piece && targetSquare.piece.color === game.selectedPiece.color) {
            let newGame = executeSwap(game, game.selectedPiece.position, actualPosition);
            setGame(newGame);
        } else {
            const newGame = makeMove(game, game.selectedPiece.position, validMove);
            setGame(newGame);
        }
        return;
      }
    }

    if (piece && piece.color === game.currentPlayer) {
      if (game.isMotivationActive) {
          if (game.motivationPieceId) {
              if (piece.id !== game.motivationPieceId) return; 
          }
      }

      const validMoves = getValidMoves(piece, game);
      setGame(prev => ({
        ...prev,
        selectedPiece: piece,
        validMoves,
      }));
    } else {
      setGame(prev => ({
        ...prev,
        selectedPiece: null,
        validMoves: [],
      }));
    }
  }, [game]);

  const handleQueenAbility = useCallback(() => {
     if (game.queenMotivationUsed[game.currentPlayer]) return;
     const newGame = activateQueenMotivation(game);
     setGame(newGame);
  }, [game]);

  const getGameAtMove = (moveIndex: number) => {
    if (moveIndex <= 0 || game.moveHistory.length === 0) {
      return game; 
    }
    return game; 
  };

  const handleReplayBack = () => {
    if (replayMoveIndex > 0) setReplayMoveIndex(prev => prev - 1);
    if (isReplaying) setIsReplaying(false);
  };

  const handleReplayForward = () => {
    if (replayMoveIndex < (game?.moveHistory?.length || 0) - 1) setReplayMoveIndex(prev => prev + 1);
    if (isReplaying) setIsReplaying(false);
  };

  const handleReplayPlay = () => setIsReplaying(!isReplaying);

  const getTurnIndicator = () => {
    const currentPlayer = game.currentPlayer;
    return `${currentPlayer === 'white' ? '⚪' : '⚫'} ${t.yourTurn}`;
  };

  const getThroneBar = () => {
    if (!game) return null;
    const whitePT = game.thronePoints.white;
    const blackPT = game.thronePoints.black;
    
    return (
      <div className="throne-bar-container">
        <div className="throne-score white">
           <span>⚪</span>
           {[...Array(4)].map((_, i) => (
             <div key={`w${i}`} className={`pt-dot ${i < whitePT ? 'filled' : ''}`} />
           ))}
        </div>
        <div className="throne-crown-icon">👑</div>
        <div className="throne-score black">
           {[...Array(4)].map((_, i) => (
             <div key={`b${i}`} className={`pt-dot ${i < blackPT ? 'filled' : ''}`} />
           ))}
           <span>⚫</span>
        </div>
      </div>
    );
  };

  // Content for Rules and Legend - Shared
  const getRulesContent = () => (
    <>
      <div className="info-block">
        <h3>🏆 {language === 'it' ? 'Obiettivi di Vittoria' : 'Victory Objectives'}</h3>
        <p style={{textAlign: 'center', marginBottom: '20px', fontStyle: 'italic', opacity: 0.8}}>
          {language === 'it' ? 'Due strade per la gloria. Scegli la tua strategia.' : 'Two paths to glory. Choose your strategy.'}
        </p>
        
        <div className="info-cards">
          <div className="info-card">
            <span className="card-icon">⚔️</span>
            <h4>{language === 'it' ? 'Regicidio' : 'Regicide'}</h4>
            <div style={{textAlign: 'left', lineHeight: '1.6'}}>
              <p>
                {language === 'it' 
                  ? 'Il Re è un pezzo mortale. Catturalo per vincere istantaneamente.'
                  : 'The King is a mortal piece. Capture it to win instantly.'}
              </p>
              <ul style={{marginTop: '10px', fontSize: '0.9em', color: '#ff6b6b'}}>
                <li>{language === 'it' ? 'Nessuno "Scacco Matto"' : 'No "Checkmate"'}</li>
                <li>{language === 'it' ? 'Il Re può essere mangiato' : 'The King can be captured'}</li>
              </ul>
            </div>
          </div>

          <div className="info-card">
            <span className="card-icon">👑</span>
            <h4>{language === 'it' ? 'Ascesa al Trono' : 'Throne Ascension'}</h4>
            <div style={{textAlign: 'left', lineHeight: '1.6'}}>
              <p>{language === 'it' ? 'Accumula 4 Punti Trono (PT) per vincere.' : 'Accumulate 4 Throne Points (PT) to win.'}</p>
              <div style={{marginTop: '10px', background: 'rgba(255, 215, 0, 0.1)', padding: '10px', borderRadius: '8px'}}>
                <strong style={{color: '#ffd700'}}>{language === 'it' ? 'Come fare punti (fine turno):' : 'How to score (end of turn):'}</strong>
                <ul style={{marginTop: '5px', fontSize: '0.9em'}}>
                  <li>✅ {language === 'it' ? 'Controlla 3 o 4 caselle centrali: +1 PT' : 'Control 3 or 4 center squares: +1 PT'}</li>
                  <li>❌ {language === 'it' ? 'Controlla 0 caselle centrali: -1 PT' : 'Control 0 center squares: -1 PT'}</li>
                </ul>
                <p style={{fontSize: '0.8em', marginTop: '8px', fontStyle: 'italic'}}>
                  {language === 'it' 
                    ? '* Il "Controllo" è determinato da chi ha più pezzi che occupano o minacciano la casella.' 
                    : '* "Control" is determined by who has more pieces occupying or threatening the square.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="info-block">
        <h3>📈 {language === 'it' ? 'Evoluzione (Livello 2)' : 'Evolution (Level 2)'}</h3>
        <p style={{textAlign: 'center', marginBottom: '20px'}}>
          {language === 'it' 
            ? 'I pezzi possono evolversi per sbloccare nuove abilità potenti.' 
            : 'Pieces can evolve to unlock powerful new abilities.'}
        </p>
        <div className="info-cards">
          <div className="info-card" style={{maxWidth: '800px', margin: '0 auto'}}>
              <h4>{language === 'it' ? 'Come Evolvere un Pezzo' : 'How to Evolve a Piece'}</h4>
              <ul style={{textAlign: 'left', paddingLeft: '20px', lineHeight: '1.8'}}>
                  <li>🗡️ <strong>{language === 'it' ? 'Cattura Gloriosa:' : 'Glorious Capture:'}</strong> {language === 'it' ? 'Mangia un pezzo che si trova nel Trono.' : 'Capture a piece standing in the Throne.'}</li>
                  <li>🛡️ <strong>{language === 'it' ? 'Cattura Titanica:' : 'Titanic Capture:'}</strong> {language === 'it' ? 'Mangia un pezzo nemico già evoluto (L2).' : 'Capture an enemy L2 piece.'}</li>
                  <li>⏳ <strong>{language === 'it' ? 'Resistenza:' : 'Endurance:'}</strong> {language === 'it' ? 'Rimani con un pezzo nel Trono per 2 turni consecutivi.' : 'Stay in the Throne for 2 consecutive turns.'}</li>
                  <li>🤴 <strong>{language === 'it' ? 'Investitura:' : 'Investiture:'}</strong> {language === 'it' ? 'Usa l\'abilità speciale del Re.' : "Use the King's special ability."}</li>
              </ul>
          </div>
        </div>
      </div>
    </>
  );

  const getLegendContent = () => (
    <div className="info-block">
      <h3>♟️ {language === 'it' ? 'Legenda e Abilità' : 'Legend & Abilities'}</h3>
      <div className="piece-grid">
        
        {/* PEDONE */}
        <div className="piece-card">
          <div className="piece-header">
            <span className="piece-icon">♟️</span>
            <h4>{language === 'it' ? 'Pedone' : 'Pawn'}</h4>
          </div>
          <div className="piece-desc">
            <p><strong>L1:</strong> {language === 'it' ? 'Muove avanti di 1. Cattura in diagonale.' : 'Moves forward 1. Captures diagonally.'}</p>
            <p className="l2-ability">
              <strong>L2 ({language === 'it' ? 'Avanguardia' : 'Vanguard'}):</strong> 
              {language === 'it' 
                ? ' Può muoversi di 1 passo in DIAGONALE anche senza catturare.' 
                : ' Can move 1 step DIAGONALLY even without capturing.'}
            </p>
          </div>
        </div>

        {/* TORRE */}
        <div className="piece-card">
          <div className="piece-header">
            <span className="piece-icon">♜</span>
            <h4>{language === 'it' ? 'Torre' : 'Rook'}</h4>
          </div>
          <div className="piece-desc">
            <p><strong>L1:</strong> {language === 'it' ? 'Movimento a croce (orizzontale/verticale) illimitato.' : 'Unlimited cross movement (horizontal/vertical).'}</p>
            <p className="l2-ability">
              <strong>L2 ({language === 'it' ? 'Bastione' : 'Bastion'}):</strong> 
              {language === 'it' 
                ? ' Può muoversi in DIAGONALE fino a 2 caselle. (Cattura solo pezzi L1 in questa modalità).' 
                : ' Can move DIAGONALLY up to 2 squares. (Captures only L1 pieces this way).'}
            </p>
          </div>
        </div>

        {/* CAVALLO */}
        <div className="piece-card">
          <div className="piece-header">
            <span className="piece-icon">♞</span>
            <h4>{language === 'it' ? 'Cavallo' : 'Knight'}</h4>
          </div>
          <div className="piece-desc">
            <p><strong>L1:</strong> {language === 'it' ? 'Movimento a "L". Salta i pezzi.' : '"L" shaped movement. Jumps over pieces.'}</p>
            <p className="l2-ability">
              <strong>L2 ({language === 'it' ? 'Rompilinee' : 'Linebreaker'}):</strong> 
              {language === 'it' 
                ? ' Dopo il salto a L, può fare 1 passo extra in orizzontale/verticale (solo movimento).' 
                : ' After L-jump, can take 1 extra orthogonal step (movement only).'}
            </p>
          </div>
        </div>

        {/* ALFIERE */}
        <div className="piece-card">
          <div className="piece-header">
            <span className="piece-icon">♝</span>
            <h4>{language === 'it' ? 'Alfiere' : 'Bishop'}</h4>
          </div>
          <div className="piece-desc">
            <p><strong>L1:</strong> {language === 'it' ? 'Movimento diagonale illimitato.' : 'Unlimited diagonal movement.'}</p>
            <p className="l2-ability">
              <strong>L2 ({language === 'it' ? 'Spettro' : 'Specter'}):</strong> 
              {language === 'it' 
                ? ' Può SALTARE sopra il primo pezzo che incontra sulla sua strada.' 
                : ' Can JUMP over the first piece in its path.'}
            </p>
          </div>
        </div>

        {/* REGINA */}
        <div className="piece-card special-card">
          <div className="piece-header">
            <span className="piece-icon">♛</span>
            <h4>{language === 'it' ? 'Regina' : 'Queen'}</h4>
          </div>
          <div className="piece-desc">
            <p><strong>L1:</strong> {language === 'it' ? 'Muove come Torre + Alfiere.' : 'Moves like Rook + Bishop.'}</p>
            <div className="special-action-box">
              <strong>✨ {language === 'it' ? 'Abilità Attiva: Motivazione' : 'Active Ability: Motivation'}</strong>
              <p>
                {language === 'it'
                  ? 'Clicca il tasto "Motivation" per scambiare la Regina con un alleato vicino (5x5). L\'alleato scambiato DEVE muoversi subito dopo.'
                  : 'Click "Motivation" button to swap Queen with a nearby ally (5x5). The swapped ally MUST move immediately.'}
              </p>
            </div>
          </div>
        </div>

        {/* RE */}
        <div className="piece-card special-card">
          <div className="piece-header">
            <span className="piece-icon">♚</span>
            <h4>{language === 'it' ? 'Re' : 'King'}</h4>
          </div>
          <div className="piece-desc">
            <p><strong>L1:</strong> {language === 'it' ? '1 passo in ogni direzione.' : '1 step in any direction.'}</p>
            <div className="special-action-box">
              <strong>✨ {language === 'it' ? 'Abilità Attiva: Investitura' : 'Active Ability: Investiture'}</strong>
              <p>
                {language === 'it'
                  ? 'Clicca "Investitura" e seleziona un alleato L1 per promuoverlo istantaneamente a L2. Questa azione consuma il turno.'
                  : 'Click "Investiture" and select an L1 ally to instantly promote it to L2. This action consumes the turn.'}
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );

  if (screen === 'menu') {
    return (
      <div className="game-container menu-screen">
        {/* Header Professionale */}
        <div className="menu-header">
          <div className="logo-section">
            <span className="logo-icon">👑</span>
            <h1 className="game-title">{t.title}</h1>
          </div>
          <div className="language-selector-menu">
            <select 
              value={language} 
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="lang-select"
            >
              {LANGUAGES.map(lang => (
                <option key={lang} value={lang}>
                  {lang === 'en' ? '🇬🇧 English' : '🇮🇹 Italiano'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Sezione Modalità di Gioco */}
        <div className="game-modes-section">
          <h2 className="section-title">
            {language === 'it' ? 'Seleziona Modalità' : 'Select Game Mode'}
          </h2>
          <div className="mode-cards">
            <button onClick={() => startGame('pvp')} className="mode-card">
              <div className="mode-icon-wrapper">
                <span className="mode-icon">👥</span>
              </div>
              <div className="mode-content">
                <h3>{t.pvp}</h3>
                <p>{language === 'it' ? 'Sfida un amico' : 'Challenge a friend'}</p>
              </div>
              <div className="mode-arrow">→</div>
            </button>
            
            <button onClick={() => startGame('pve')} className="mode-card featured">
              <div className="mode-icon-wrapper">
                <span className="mode-icon">🤖</span>
              </div>
              <div className="mode-content">
                <h3>{t.pve}</h3>
                <p>{language === 'it' ? 'Gioca contro l\'AI' : 'Play against AI'}</p>
              </div>
              <div className="mode-arrow">→</div>
            </button>
            
            <button onClick={() => startGame('eve')} className="mode-card">
              <div className="mode-icon-wrapper">
                <span className="mode-icon">⚔️</span>
              </div>
              <div className="mode-content">
                <h3>{t.eve}</h3>
                <p>{language === 'it' ? 'Guarda AI vs AI' : 'Watch AI vs AI'}</p>
              </div>
              <div className="mode-arrow">→</div>
            </button>
          </div>
        </div>

        {/* Sezione Regole e Legenda - UPDATED */}
        <div className="rules-section">
          <div className="rules-header">
            <h2 className="section-title">
              {language === 'it' ? 'Guida al Gioco' : 'Game Guide'}
            </h2>
            <div className="rules-tabs">
              <button 
                onClick={() => setInfoSubTab('rules')} 
                className={`rules-tab ${infoSubTab === 'rules' ? 'active' : ''}`}
              >
                {language === 'it' ? '📖 Regole Base' : '📖 Basic Rules'}
              </button>
              <button 
                onClick={() => setInfoSubTab('legend')} 
                className={`rules-tab ${infoSubTab === 'legend' ? 'active' : ''}`}
              >
                {language === 'it' ? '♟️ Pezzi & Poteri' : '♟️ Pieces & Powers'}
              </button>
            </div>
          </div>
          
          <div className="rules-content">
            {infoSubTab === 'rules' ? getRulesContent() : getLegendContent()}
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'pve-difficulty') {
      return (
          <div className="game-container menu-screen">
            <div className="menu-header">
                <div className="logo-section">
                    <span className="logo-icon">👑</span>
                    <h1 className="game-title">{t.title}</h1>
                </div>
                <button onClick={() => setScreen('menu')} className="btn-simple" title={language === 'it' ? 'Indietro' : 'Back'}>
                    ← Back
                </button>
            </div>
            
            <div className="game-modes-section">
              <h2 className="section-title">
                  🤖 {language === 'it' ? 'Seleziona il tuo avversario' : 'Select Your Opponent'}
              </h2>
              <div className="mode-cards ai-cards">
                  {DIFFICULTIES.map(d => (
                      <button key={d} onClick={() => setDifficulty(d)} className={`mode-card ai-card ${difficulty === d ? 'active' : ''}`}>
                          <div className="mode-icon-wrapper ai-avatar">
                              <span className="mode-icon">{getAIAvatar(d)}</span>
                          </div>
                          <div className="mode-content">
                              <h3>{getDifficultyLabel(d, language)}</h3>
                          </div>
                          {difficulty === d && (
                            <div className="selected-indicator">✅</div>
                          )}
                      </button>
                  ))}
              </div>
              <div className="action-buttons centered">
                <button onClick={startPvE} className="btn-primary-action start-btn-large">
                  <span className="btn-action-icon">🪙</span>
                  <span>{language === 'it' ? 'Lancia Moneta!' : 'Flip Coin!'}</span>
                </button>
              </div>
            </div>
          </div>
      );
  }

  if (screen === 'eve-difficulty') {
      return (
          <div className="game-container menu-screen">
              <div className="menu-header">
                <div className="logo-section">
                    <span className="logo-icon">👑</span>
                    <h1 className="game-title">{t.title}</h1>
                </div>
                <button onClick={() => setScreen('menu')} className="btn-simple" title={language === 'it' ? 'Indietro' : 'Back'}>
                    ← Back
                </button>
            </div>

            <div className="game-modes-section">
               <h2 className="section-title">
                    ⚔️ {language === 'it' ? 'Configura lo Scontro' : 'Configure the Battle'}
               </h2>
               <div className="eve-config">
                    <div className="eve-side">
                        <h3 className="eve-side-title">⚪ {language === 'it' ? 'Bianco' : 'White'}</h3>
                        <div className="ai-selector">
                            {DIFFICULTIES.map(d => (
                                <button key={`w${d}`} onClick={() => setDifficultyWhite(d)} className={`ai-option ${difficultyWhite === d ? 'active' : ''}`}>
                                    <span className="ai-option-avatar">{getAIAvatar(d)}</span>
                                    <span className="ai-option-name">{getDifficultyLabel(d, language)}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="eve-vs"><span className="vs-badge">VS</span></div>
                    <div className="eve-side">
                        <h3 className="eve-side-title">⚫ {language === 'it' ? 'Nero' : 'Black'}</h3>
                        <div className="ai-selector">
                            {DIFFICULTIES.map(d => (
                                <button key={`b${d}`} onClick={() => setDifficultyBlack(d)} className={`ai-option ${difficultyBlack === d ? 'active' : ''}`}>
                                    <span className="ai-option-avatar">{getAIAvatar(d)}</span>
                                    <span className="ai-option-name">{getDifficultyLabel(d, language)}</span>
                                </button>
                            ))}
                        </div>
                    </div>
               </div>
               <div className="action-buttons centered">
                    <button onClick={startEvE} className="btn-primary-action start-btn-large">
                    <span className="btn-action-icon">⚔️</span>
                    <span>{language === 'it' ? 'Inizia Partita!' : 'Start Match!'}</span>
                    </button>
               </div>
            </div>
          </div>
      );
  }

  if (screen === 'coinflip') {
    return (
      <div className="game-container">
        <CoinFlip onComplete={handleCoinFlipComplete} />
      </div>
    );
  }

  const displayGame = isReplayMode ? getGameAtMove(replayMoveIndex) : game;

  if (!displayGame || !displayGame.board) return <div>Loading...</div>;

  return (
    <div className="game-container game-screen">
      {/* Header - Updated with Options/Info */}
      <div className="game-top-bar">
        <div className="game-logo-small">
            <span className="logo-icon-small">👑</span>
            <span className="game-title-small">KING'S ASCENT</span>
        </div>
        <div className="header-center">
             {/* Can put turn indicator here if needed, or keep at bottom */}
        </div>
        <div className="header-right-buttons">
            <button onClick={() => setShowGameInfo(true)} className="btn-header">INFO</button>
            <button onClick={() => setShowOptions(true)} className="btn-header">OPTIONS</button>
            <button onClick={() => setScreen('menu')} className="btn-header">MENU</button>
        </div>
      </div>

      {/* Main Area - Conserved from Current Project */}
      <div className="game-main-area">
        <div className="game-play-container">
            {/* Left Panel (White) */}
            <div className="ai-panel left-panel">
                <div className="ai-speech-container">
                    {whiteCommentary && <div className="ai-speech-bubble">{whiteCommentary}</div>}
                </div>
                <div className="ai-avatar">
                    {game.mode === 'eve' ? getAIAvatar(difficultyWhite) : (game.playerRole === 'white' ? '👤' : getAIAvatar(difficulty))}
                </div>
                <div style={{color: '#fff', fontWeight: 'bold', marginBottom: '10px'}}>WHITE</div>
                <div className="ability-controls">
                    <button 
                        className={`ability-btn ${game.queenMotivationUsed.white ? 'used' : ''}`}
                        onClick={() => { if(game.currentPlayer === 'white' && (game.mode === 'pvp' || game.playerRole === 'white')) handleQueenAbility() }}
                        disabled={game.queenMotivationUsed.white || game.currentPlayer !== 'white' || (game.mode === 'pve' && game.playerRole !== 'white')}
                        title="Queen's Motivation: Swap places with an ally"
                    >
                        ♕ Motivation
                    </button>
                    <button 
                        className={`ability-btn ${game.kingInvestitureUsed.white ? 'used' : ''}`}
                        onClick={() => { 
                             if(game.currentPlayer === 'white' && (game.mode === 'pvp' || game.playerRole === 'white')) {
                                 if (game.selectedPiece && game.selectedPiece.level === 1 && game.selectedPiece.color === 'white') {
                                     const newGame = activateKingInvestiture(game, game.selectedPiece.id);
                                     if (newGame !== game) setGame(newGame);
                                 }
                             }
                        }}
                        disabled={game.kingInvestitureUsed.white || game.currentPlayer !== 'white' || (game.mode === 'pve' && game.playerRole !== 'white')}
                        title="King's Investiture: Promote selected L1 piece (Skip turn)"
                    >
                        ♔ Investiture
                    </button>
                </div>
            </div>

            {/* Board Area */}
            <div className="board-area">
                <div className="board-top-section">
                    {getThroneBar()}
                </div>
                
                <div className="board-container">
                    <div className="board">
                        {(displayGame.isBoardFlipped ? [...displayGame.board].reverse() : displayGame.board).map((row, r) => 
                            (displayGame.isBoardFlipped ? [...row].reverse() : row).map((sq, c) => {
                                const isSelectedSquare = game.selectedPiece && 
                                    game.selectedPiece.position.row === sq.position.row && 
                                    game.selectedPiece.position.col === sq.position.col;
                                
                                const isValid = game.validMoves.some(m => m.row === sq.position.row && m.col === sq.position.col);
                                
                                return (
                                    <Square 
                                        key={`${sq.position.row}-${sq.position.col}`}
                                        position={sq.position}
                                        piece={sq.piece}
                                        isLight={(r + c) % 2 === 0}
                                        isSelected={!!isSelectedSquare}
                                        isValidMove={isValid}
                                        isThrone={isThroneSquare(sq.position)}
                                        onClick={() => handleSquareClick(sq.position.row, sq.position.col)}
                                        lightColor={boardTheme.lightSquare}
                                        darkColor={boardTheme.darkSquare}
                                        selectedColor={boardTheme.selectedSquare}
                                        selectedBorder={boardTheme.selectedBorder}
                                        throneGlow={boardTheme.throneGlow}
                                        throneBorder={boardTheme.throneBorder}
                                    />
                                );
                            })
                        )}
                    </div>
                </div>

                <div className="board-bottom-section">
                    {isReplayMode ? (
                        <div className="replay-controls-below-board">
                           <button onClick={handleReplayBack} className="replay-btn-small">⏪</button>
                           <span className="replay-info">{Math.floor(replayMoveIndex/2)+1}</span>
                           <button onClick={handleReplayPlay} className="replay-btn-small">
                               {isReplaying ? '⏸' : '▶'}
                           </button>
                           <button onClick={handleReplayForward} className="replay-btn-small">⏩</button>
                        </div>
                    ) : (
                        <div className="turn-badge-bottom">{getTurnIndicator()}</div>
                    )}
                </div>
            </div>

            {/* Right Panel (Black) */}
            <div className="ai-panel right-panel">
                <div className="ai-speech-container">
                    {blackCommentary && <div className="ai-speech-bubble">{blackCommentary}</div>}
                </div>
                <div className="ai-avatar">
                    {game.mode === 'eve' ? getAIAvatar(difficultyBlack) : (game.playerRole === 'black' ? '👤' : getAIAvatar(difficulty))}
                </div>
                <div style={{color: '#fff', fontWeight: 'bold', marginBottom: '10px'}}>BLACK</div>
                <div className="ability-controls">
                    <button 
                        className={`ability-btn ${game.queenMotivationUsed.black ? 'used' : ''}`}
                        onClick={() => { if(game.currentPlayer === 'black' && (game.mode === 'pvp' || game.playerRole === 'black')) handleQueenAbility() }}
                        disabled={game.queenMotivationUsed.black || game.currentPlayer !== 'black' || (game.mode === 'pve' && game.playerRole !== 'black')}
                    >
                        ♕ Motivation
                    </button>
                    <button 
                        className={`ability-btn ${game.kingInvestitureUsed.black ? 'used' : ''}`}
                        onClick={() => { 
                             if(game.currentPlayer === 'black' && (game.mode === 'pvp' || game.playerRole === 'black')) {
                                 if (game.selectedPiece && game.selectedPiece.level === 1 && game.selectedPiece.color === 'black') {
                                     const newGame = activateKingInvestiture(game, game.selectedPiece.id);
                                     if (newGame !== game) setGame(newGame);
                                 }
                             }
                        }}
                        disabled={game.kingInvestitureUsed.black || game.currentPlayer !== 'black' || (game.mode === 'pve' && game.playerRole !== 'black')}
                    >
                        ♔ Investiture
                    </button>
                </div>
            </div>
        </div>
      </div>

      {/* Victory Overlay */}
      {game.gameState !== 'playing' && !victoryOverlayClosed && (
        <div className="modal-overlay victory-overlay">
          <div className="modal-card victory-card">
             <div className="victory-emoji">🏆</div>
             <h2 className="victory-title">{game.gameState === 'draw' ? 'Draw!' : (game.gameState === 'white-wins' ? 'White Wins!' : 'Black Wins!')}</h2>
             <p className="victory-subtitle">{game.winReason === 'regicide' ? 'Regicide!' : 'Ascension!'}</p>
             <div className="victory-actions">
                <button onClick={restartGame} className="btn-primary">Play Again</button>
                <button onClick={() => setVictoryOverlayClosed(true)} className="btn-text">Close Overlay</button>
             </div>
          </div>
        </div>
      )}

      {/* Info Modal */}
      {showGameInfo && (
        <div className="modal-overlay" onClick={() => setShowGameInfo(false)}>
           <div className="modal-card info-modal-content" onClick={e => e.stopPropagation()}>
              <div className="info-header">
                  <h2 style={{color: '#ffd700', textAlign: 'center'}}>{language === 'it' ? 'INFO & REGOLE' : 'INFO & RULES'}</h2>
                  <div style={{display: 'flex', justifyContent: 'center', gap: '20px', marginTop: '10px'}}>
                      <button 
                        onClick={() => setInfoSubTab('rules')} 
                        className={`rules-tab ${infoSubTab === 'rules' ? 'active' : ''}`}
                        style={{background: infoSubTab === 'rules' ? 'rgba(255,215,0,0.2)' : 'transparent'}}
                      >
                        {language === 'it' ? 'Regole' : 'Rules'}
                      </button>
                      <button 
                        onClick={() => setInfoSubTab('legend')} 
                        className={`rules-tab ${infoSubTab === 'legend' ? 'active' : ''}`}
                        style={{background: infoSubTab === 'legend' ? 'rgba(255,215,0,0.2)' : 'transparent'}}
                      >
                        {language === 'it' ? 'Legenda' : 'Legend'}
                      </button>
                  </div>
              </div>
              <div className="info-body modal-content-inner">
                  {infoSubTab === 'rules' ? getRulesContent() : getLegendContent()}
              </div>
              <button onClick={() => setShowGameInfo(false)} className="btn-close-simple">Close</button>
           </div>
        </div>
      )}

      {/* Options Modal */}
      {showOptions && (
        <div className="modal-overlay" onClick={() => setShowOptions(false)}>
           <div className="modal-card options-modal-content" onClick={e => e.stopPropagation()}>
              <h3 className="options-section-title">Board Theme</h3>
              <div className="theme-grid">
                  {BOARD_THEMES.map(theme => (
                      <button key={theme.id} onClick={() => setBoardTheme(theme)} className={`theme-option ${boardTheme.id === theme.id ? 'active' : ''}`}>
                          <div style={{width: '100%', height: '40px', background: theme.lightSquare, marginBottom: '5px'}}></div>
                          <div style={{width: '100%', height: '40px', background: theme.darkSquare}}></div>
                          <span style={{marginTop: '10px', color: 'white'}}>{theme.name}</span>
                      </button>
                  ))}
              </div>
              <button onClick={() => setShowOptions(false)} className="btn-close-simple">Close</button>
           </div>
        </div>
      )}

    </div>
  );
}

export default Board;
