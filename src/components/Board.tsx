import { useState, useCallback, useEffect, useRef } from 'react';
import type { Position, GameMode, Piece, Difficulty, Language } from '../constants';
import Square from './Square';
import CoinFlip from './CoinFlip';
import { initializeGame, getValidMoves, makeMove, isSamePosition, isThroneSquare, activateWarCry, flipPosition, unflipPosition } from '../gameLogic';
import { getAIMoveWithOllama } from '../aiService';
import { UI_TEXT, getDifficultyLabel, DIFFICULTIES, LANGUAGES } from '../i18n';
import { BOARD_THEMES, getDefaultTheme, type BoardTheme } from '../boardThemes';
import './Board.css';

type Screen = 'menu' | 'pve-difficulty' | 'eve-difficulty' | 'coinflip' | 'game';
type Tab = 'modes' | 'info' | 'rules' | 'legend' | 'options';

const getAIAvatar = (difficulty: Difficulty): string => {
  switch (difficulty) {
    case 'insecure':
      return '😰';
    case 'buddy':
      return '😎';
    case 'optimus':
      return '🤖';
    case 'knowitall':
      return '😏';
    default:
      return '🤖';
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
  const [activeTab, setActiveTab] = useState<Tab>('modes');
  const [infoSubTab, setInfoSubTab] = useState<'rules' | 'legend'>('rules');
  const [showGameInfo, setShowGameInfo] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(getDefaultTheme());
  const [victoryOverlayClosed, setVictoryOverlayClosed] = useState(false);
  const [whiteCommentary, setWhiteCommentary] = useState<string>('');
  const [blackCommentary, setBlackCommentary] = useState<string>('');
  const [isReplayMode, setIsReplayMode] = useState(false);
  const [replayMoveIndex, setReplayMoveIndex] = useState(0);
  const [isReplaying, setIsReplaying] = useState(false);
  const replayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t = UI_TEXT[language];

  useEffect(() => {
    return () => {
      if (aiTimeoutRef.current) {
        clearTimeout(aiTimeoutRef.current);
      }
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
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
      }, 1000); // 1 secondo per mossa
    }
    return () => clearInterval(interval);
  }, [isReplaying, game.moveHistory.length]);

  useEffect(() => {
    if (game.gameState !== 'playing') return;
    
    const isAITurn = 
      (game.mode === 'pve' && game.playerRole !== 'spectator' && game.currentPlayer !== game.playerRole) ||
      (game.mode === 'eve');
    
    if (isAITurn && !game.isThinking) {
      setGame(prev => ({ ...prev, isThinking: true }));
      if (game.currentPlayer === 'white') {
        setWhiteCommentary('');
      } else {
        setBlackCommentary('');
      }
      
      const currentDifficulty = game.mode === 'eve' 
        ? (game.currentPlayer === 'white' ? difficultyWhite : difficultyBlack)
        : difficulty;
      
      // Small delay to simulate thinking and make it feel more natural
      // Extra delay for AI vs AI to prevent page freezing
      const baseDelay = 800 + Math.random() * 1200;
      const extraAIDelay = game.mode === 'eve' ? 500 : 0;
      const totalDelay = baseDelay + extraAIDelay;
      
      aiTimeoutRef.current = setTimeout(() => {
        getAIMoveWithOllama(game, currentDifficulty, language, game.isBoardFlipped).then((result) => {
          if (result) {
            const commentaryToSet = result.commentary;
            const colorToSet = game.currentPlayer;
            const shouldWarCry = result.useWarCry;
            
            console.log(`🎭 AI Commentary (${colorToSet}):`, commentaryToSet);
            
            // Set commentary in separate state
            if (colorToSet === 'white') {
              setWhiteCommentary(commentaryToSet);
            } else {
              setBlackCommentary(commentaryToSet);
            }
            
            setGame(prevGame => {
              let updatedGame = prevGame;
              if (shouldWarCry) {
                updatedGame = activateWarCry(updatedGame);
              }
              updatedGame = makeMove(updatedGame, result.from, result.to);
              return { 
                ...updatedGame, 
                isThinking: false 
              };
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
    if (aiTimeoutRef.current) {
      clearTimeout(aiTimeoutRef.current);
    }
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
      // Controlla se questa posizione è una mossa valida (anche se c'è un pezzo - potrebbe essere uno swap)
      const validMove = game.validMoves.find(move => isSamePosition(move, actualPosition));
      
      if (validMove) {
        // Esegui la mossa (normale o swap)
        // IMPORTANTE: Passa validMove (non actualPosition) per preservare isWarCrySwap e toPieceId
        const newGame = makeMove(game, game.selectedPiece.position, validMove);
        setGame(newGame);
        return;
      }
    }

    if (piece && piece.color === game.currentPlayer) {
      const validMoves = getValidMoves(piece, game.board, game);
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

  const handleWarCry = useCallback(() => {
    console.log('>>> War Cry button CLICKED <<<');
    console.log('game.mode:', game.mode);
    console.log('game.currentPlayer:', game.currentPlayer);
    console.log('game.playerRole:', game.playerRole);
    console.log('game.warCryUsed.white:', game.warCryUsed.white);
    console.log('game.warCryUsed.black:', game.warCryUsed.black);
    console.log('game.gameState:', game.gameState);
    
    if (game.mode === 'eve') {
      console.log('BLOCKED: EVE mode');
      return;
    }
    if (game.mode === 'pve' && game.currentPlayer !== game.playerRole) {
      console.log('BLOCKED: not your turn (current:', game.currentPlayer, 'role:', game.playerRole, ')');
      return;
    }
    
    const newGame = activateWarCry(game);
    if (newGame !== game) {
      console.log('SUCCESS: War Cry activated!');
      setGame(newGame);
    } else {
      console.log('FAILED: War Cry not activated (check logs above)');
    }
  }, [game]);

  const resetGame = useCallback(() => {
    if (aiTimeoutRef.current) {
      clearTimeout(aiTimeoutRef.current);
    }
    setIsReplayMode(false);
    setVictoryOverlayClosed(false);
    setWhiteCommentary('');
    setBlackCommentary('');
    setScreen('menu');
    setGame(initializeGame());
  }, []);

  const getMoveInfo = (row: number, col: number): { isValidMove: boolean; isL2Move: boolean; isPawnL2Move: boolean; isWarCrySwap: boolean; isSwapWithAlly: boolean; l2AbilityType?: string } => {
    const actualPosition = game.isBoardFlipped 
      ? unflipPosition({ row, col }, true)
      : { row, col };
    const move = game.validMoves.find(m => m.row === actualPosition.row && m.col === actualPosition.col);
    
    if (!move) {
      return { isValidMove: false, isL2Move: false, isPawnL2Move: false, isWarCrySwap: false, isSwapWithAlly: false };
    }
    
    const square = game.board[actualPosition.row][actualPosition.col];
    const hasAlly = square.piece && square.piece.color === game.currentPlayer && game.selectedPiece && square.piece.id !== game.selectedPiece.id;
    const isSwapWithAlly = move.isWarCrySwap && hasAlly;
    
    return {
      isValidMove: true, // All valid moves including swaps should be clickable
      isL2Move: move.isL2Ability === true,
      isPawnL2Move: move.isPawnL2Move === true,
      isWarCrySwap: move.isWarCrySwap === true,
      isSwapWithAlly: isSwapWithAlly as boolean,
      l2AbilityType: move.l2AbilityType
    };
  };

  const isSelected = (row: number, col: number): boolean => {
    if (!game.selectedPiece) return false;
    const actualPos = game.isBoardFlipped
      ? flipPosition(game.selectedPiece.position, true)
      : game.selectedPiece.position;
    return actualPos.row === row && actualPos.col === col;
  };

  const isLastMove = (row: number, col: number): 'from' | 'to' | null => {
    if (!game.lastMove) return null;
    
    const displayedFrom = game.isBoardFlipped
      ? flipPosition(game.lastMove.from, true)
      : game.lastMove.from;
    const displayedTo = game.isBoardFlipped
      ? flipPosition(game.lastMove.to, true)
      : game.lastMove.to;
    
    if (displayedFrom.row === row && displayedFrom.col === col) return 'from';
    if (displayedTo.row === row && displayedTo.col === col) return 'to';
    return null;
  };

  const isPieceUnderWarCry = (piece: Piece | null): boolean => {
    if (!piece) return false;
    if (!game.warCryActive) return false;
    if (game.warCryTurn !== piece.color) return false;
    
    const king = game.board.flat().find(s => 
      s.piece?.type === 'king' && s.piece.color === piece.color
    )?.piece;
    
    if (!king) return false;
    
    const rowDiff = Math.abs(piece.position.row - king.position.row);
    const colDiff = Math.abs(piece.position.col - king.position.col);
    
    return rowDiff <= 1 && colDiff <= 1 && (rowDiff > 0 || colDiff > 0);
  };

  const getTurnIndicator = () => {
    const currentPlayer = game.currentPlayer;
    const isPlayerTurn = game.mode === 'pvp' || (game.mode === 'pve' && game.playerRole === currentPlayer);
    
    if (game.mode === 'eve') {
      return `${currentPlayer === 'white' ? '⚪' : '⚫'} ${getDifficultyLabel(currentPlayer === 'white' ? difficultyWhite : difficultyBlack, language)} ${t.aiTurn}`;
    } else if (game.mode === 'pve') {
      if (isPlayerTurn) {
        return `👤 ${t.yourTurn}`;
      } else {
        return `${getAIAvatar(difficulty)} ${getDifficultyLabel(difficulty, language)} ${t.aiTurn}`;
      }
    } else {
      return `${currentPlayer === 'white' ? '⚪ White' : '⚫ Black'} ${t.yourTurn}`;
    }
  };

  const getThroneClass = (row: number, col: number): string => {
    const actualRow = game.isBoardFlipped ? 7 - row : row;
    if (actualRow === 3 && col === 3) return 'throne-top-left';
    if (actualRow === 3 && col === 4) return 'throne-top-right';
    if (actualRow === 4 && col === 3) return 'throne-bottom-left';
    if (actualRow === 4 && col === 4) return 'throne-bottom-right';
    return '';
  };

  const getThroneIndicator = () => {
    const indicators = [];
    
    // Safety check
    if (!game || !game.throneControlledSquares) return null;

    const whiteProgress = game.throneControlledSquares.white;
    const blackProgress = game.throneControlledSquares.black;
    const whiteConsecutive = game.throneConsecutiveTurns.white;
    const blackConsecutive = game.throneConsecutiveTurns.black;
    const whiteCounter = game.throneCounters.white;
    const blackCounter = game.throneCounters.black;
    
    if (whiteProgress >= 3 || whiteConsecutive > 0 || whiteCounter > 0) {
      // Calcola bonus Regina L2
      const queenBonus = whiteProgress > 4 ? whiteProgress - 4 : 0;
      const baseSquares = whiteProgress - queenBonus;
      
      indicators.push(
        <div key="white" className={`throne-indicator ${whiteConsecutive > 0 ? 'active' : ''}`}>
          <span className="throne-crown-small">👑</span>
          <span className="throne-color">White</span>
          <span className="throne-squares">
            {baseSquares}/4
            {queenBonus > 0 && <span className="queen-bonus"> +{queenBonus}♕</span>}
          </span>
          <span className="throne-progress">({whiteCounter}/2)</span>
          {whiteConsecutive >= 1 && <span className="throne-warning">⚠️</span>}
          {whiteConsecutive >= 2 && <span className="throne-victory">🎉</span>}
        </div>
      );
    }
    
    if (blackProgress >= 3 || blackConsecutive > 0 || blackCounter > 0) {
      // Calcola bonus Regina L2
      const queenBonus = blackProgress > 4 ? blackProgress - 4 : 0;
      const baseSquares = blackProgress - queenBonus;
      
      indicators.push(
        <div key="black" className={`throne-indicator ${blackConsecutive > 0 ? 'active' : ''}`}>
          <span className="throne-crown-small">👑</span>
          <span className="throne-color">Black</span>
          <span className="throne-squares">
            {baseSquares}/4
            {queenBonus > 0 && <span className="queen-bonus"> +{queenBonus}♕</span>}
          </span>
          <span className="throne-progress">({blackCounter}/2)</span>
          {blackConsecutive >= 1 && <span className="throne-warning">⚠️</span>}
          {blackConsecutive >= 2 && <span className="throne-victory">🎉</span>}
        </div>
      );
    }
    
    return indicators.length > 0 ? (
      <div className="throne-indicators-container">
        {indicators}
      </div>
    ) : null;
  };

  const handleReplayBack = () => {
    if (replayMoveIndex > 0) {
      setReplayMoveIndex(prev => prev - 1);
    }
    if (isReplaying) {
      setIsReplaying(false);
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
    }
  };

  const handleReplayForward = () => {
    if (replayMoveIndex < (game.moveHistory?.length || 0) - 1) {
      setReplayMoveIndex(prev => prev + 1);
    }
    if (isReplaying) {
      setIsReplaying(false);
    }
  };

  const handleReplayPlay = () => {
    setIsReplaying(!isReplaying);
  };

  // Get current AI info for display
  const getCurrentAIInfo = () => {
    if (game.mode === 'eve') {
      return {
        difficulty: game.currentPlayer === 'white' ? difficultyWhite : difficultyBlack,
        isActive: true
      };
    } else if (game.mode === 'pve') {
      return {
        difficulty,
        isActive: game.currentPlayer !== game.playerRole
      };
    }
    return null;
  };

  const currentAIInfo = getCurrentAIInfo();
  const showAIAvatar = game.mode === 'pve' || game.mode === 'eve';

  // Render menu screen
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

        {/* Sezione Regole e Legenda */}
        <div className="rules-section">
          <div className="rules-header">
            <h2 className="section-title">
              {language === 'it' ? 'Come Giocare' : 'How to Play'}
            </h2>
            <div className="rules-tabs">
              <button 
                onClick={() => setInfoSubTab('rules')} 
                className={`rules-tab ${infoSubTab === 'rules' ? 'active' : ''}`}
              >
                {language === 'it' ? '📖 Regole' : '📖 Rules'}
              </button>
              <button 
                onClick={() => setInfoSubTab('legend')} 
                className={`rules-tab ${infoSubTab === 'legend' ? 'active' : ''}`}
              >
                {language === 'it' ? '♟️ Legenda' : '♟️ Legend'}
              </button>
            </div>
          </div>
          
          <div className="rules-content">
{infoSubTab === 'rules' && (
  <>
    {/* VICTORY OBJECTIVES - UNIFIED */}
    <div className="info-block">
      <h3>🏆 {language === 'it' ? 'Obiettivi di Vittoria' : 'Victory Objectives'}</h3>
      <p style={{marginBottom: '20px', textAlign: 'center', opacity: 0.9}}>
        {language === 'it' 
          ? 'Ci sono due modi per vincere la partita. Scegli la strategia che preferisci!' 
          : 'There are two ways to win the game. Choose the strategy you prefer!'}
      </p>
      
      <div className="info-cards">
        {/* THRONE CONQUEST */}
        <div className="info-card">
          <span className="card-icon">👑</span>
          <h4>{language === 'it' ? 'Conquista del Trono' : 'Throne Conquest'}</h4>
          <div style={{textAlign: 'left', lineHeight: '1.6'}}>
            <p style={{marginBottom: '12px'}}>
              {language === 'it' 
                ? 'Controlla 3 o più caselle del Trono per 2 turni consecutivi.' 
                : 'Control 3 or more Throne squares for 2 consecutive turns.'}
            </p>
            
            <p style={{fontWeight: 'bold', color: '#ffd700', marginTop: '12px'}}>
              {language === 'it' ? 'Il Trono (4 caselle centrali):' : 'The Throne (4 central squares):'}
            </p>
            <p style={{fontSize: '0.9em', marginTop: '5px'}}>d4, d5, e4, e5</p>
            
            <p style={{fontWeight: 'bold', color: '#4ecdc4', marginTop: '12px'}}>
              {language === 'it' ? 'Come controllare:' : 'How to control:'}
            </p>
            <ul style={{paddingLeft: '18px', fontSize: '0.9em', marginTop: '5px'}}>
              <li>{language === 'it' ? 'Metti un pezzo sulla casella' : 'Place a piece on the square'}</li>
              <li>{language === 'it' ? 'Oppure minaccia la casella (solo tu)' : 'Or threaten it (only you)'}</li>
            </ul>
            
            <p style={{fontWeight: 'bold', color: '#ff6b6b', marginTop: '12px'}}>
              {language === 'it' ? '⚠️ Caselle Contese' : '⚠️ Contested Squares'}
            </p>
            <p style={{fontSize: '0.85em', marginTop: '5px'}}>
              {language === 'it' 
                ? 'Se entrambi minacciano = non conta per nessuno!' 
                : 'If both threaten = counts for neither!'}
            </p>
            
            <p style={{fontWeight: 'bold', color: '#ffd93d', marginTop: '12px'}}>
              {language === 'it' ? 'Contatore: 0 → 1 → 2' : 'Counter: 0 → 1 → 2'}
            </p>
            <p style={{fontSize: '0.85em', marginTop: '5px'}}>
              {language === 'it' 
                ? '3+ caselle: +1 | <3 caselle: -1 | Non si resetta!' 
                : '3+ squares: +1 | <3 squares: -1 | Doesn\'t reset!'}
            </p>
          </div>
        </div>
        
        {/* REGICIDE */}
        <div className="info-card">
          <span className="card-icon">⚔️</span>
          <h4>{language === 'it' ? 'Regicidio' : 'Regicide'}</h4>
          <div style={{textAlign: 'left', lineHeight: '1.6'}}>
            <p style={{marginBottom: '12px'}}>
              {language === 'it' 
                ? 'Cattura il Re avversario come un pezzo normale.' 
                : 'Capture the enemy King like a normal piece.'}
            </p>
            
            <p style={{fontWeight: 'bold', color: '#ff6b6b', marginTop: '12px'}}>
              {language === 'it' ? 'Niente "Scacco Matto"!' : 'No "Checkmate"!'}
            </p>
            <p style={{fontSize: '0.9em', marginTop: '5px'}}>
              {language === 'it' 
                ? 'Il Re può essere mangiato come qualsiasi altro pezzo. Non c\'è avviso di scacco.' 
                : 'The King can be captured like any other piece. There is no check warning.'}
            </p>
            
            <p style={{fontWeight: 'bold', color: '#ffd700', marginTop: '12px'}}>
              {language === 'it' ? 'Strategia Consigliata:' : 'Recommended Strategy:'}
            </p>
            <ul style={{paddingLeft: '18px', fontSize: '0.9em', marginTop: '5px'}}>
              <li>{language === 'it' ? 'Avvicina pezzi al Re nemico' : 'Move pieces near enemy King'}</li>
              <li>{language === 'it' ? 'Usa War Cry per attacchi veloci' : 'Use War Cry for fast attacks'}</li>
              <li>{language === 'it' ? 'Proteggi sempre il tuo Re!' : 'Always protect your King!'}</li>
            </ul>
            
            <p style={{fontWeight: 'bold', color: '#4ecdc4', marginTop: '12px'}}>
              {language === 'it' ? 'Vantaggi:' : 'Advantages:'}
            </p>
            <p style={{fontSize: '0.85em', marginTop: '5px'}}>
              {language === 'it' 
                ? 'Vittoria immediata, non devi aspettare i turni del Trono.' 
                : 'Immediate win, no need to wait for Throne turns.'}
            </p>
          </div>
        </div>
      </div>
    </div>

    {/* WAR CRY - BALANCED */}
    <div className="info-block">
      <h3>📢 {language === 'it' ? 'Grido di Guerra – Ridisposizione Reale' : 'War Cry – Royal Repositioning'}</h3>
      <div className="info-card" style={{maxWidth: '100%', background: 'rgba(102, 126, 234, 0.2)'}}>
        <span className="card-icon">⚡</span>
        <h4>{language === 'it' ? 'Potere Speciale del Re (1x per partita)' : 'King\'s Special Power (1x per game)'}</h4>
        <div style={{textAlign: 'left', lineHeight: '1.6'}}>
          <p style={{marginBottom: '12px'}}>
            {language === 'it' 
              ? 'All\'INIZIO del proprio turno, se il Re NON è minacciato, il giocatore può attivare il War Cry.' 
              : 'At the START of your turn, if the King is NOT threatened, you can activate War Cry.'}
          </p>
          
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '15px'}}>
            <div>
              <p style={{fontWeight: 'bold', color: '#4ecdc4'}}>
                {language === 'it' ? '🔄 Scambio Posizione:' : '🔄 Position Swap:'}
              </p>
              <ul style={{paddingLeft: '18px', fontSize: '0.9em', marginTop: '5px'}}>
                <li>{language === 'it' ? 'Pezzi adiacenti al Re (8 caselle)' : 'Pieces adjacent to King (8 squares)'}</li>
                <li>{language === 'it' ? 'Possono scambiare con altro pezzo alleato a distanza 1' : 'Can swap with another allied piece within 1 square'}</li>
                <li>{language === 'it' ? 'Il Re NON può partecipare allo scambio' : 'The King CANNOT participate in swap'}</li>
              </ul>
            </div>
            <div>
              <p style={{fontWeight: 'bold', color: '#ff6b6b'}}>
                {language === 'it' ? '❌ Limitazioni:' : '❌ Limitations:'}
              </p>
              <ul style={{paddingLeft: '18px', fontSize: '0.9em', marginTop: '5px'}}>
                <li>{language === 'it' ? 'Solo 1 volta per partita' : 'Only 1 time per game'}</li>
                <li>{language === 'it' ? 'Il Re NON può muovere' : 'King CANNOT move'}</li>
                <li>{language === 'it' ? 'Pezzi che scambiano NON possono catturare' : 'Swapped pieces CANNOT capture'}</li>
              </ul>
            </div>
          </div>
          
          <div style={{marginTop: '15px', padding: '12px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px', borderLeft: '4px solid #ffd700'}}>
            <p style={{fontWeight: 'bold', color: '#ffd700', marginBottom: '8px'}}>
              {language === 'it' ? '💡 Esempio Pratico:' : '💡 Practical Example:'}
            </p>
            <p style={{fontSize: '0.9em'}}>
              {language === 'it' 
                ? 'Re in e1 con Cavallo in d3 e Torre in f2. Attivi War Cry. Il Cavallo può scambiare con la Torre (d3 ↔ f2), poi muoversi normalmente. Ma il Cavallo non può catturare in questo turno!' 
                : 'King on e1 with Knight on d3 and Rook on f2. Activate War Cry. Knight can swap with Rook (d3 ↔ f2), then move normally. But Knight cannot capture this turn!'}
            </p>
          </div>
          
          <p style={{marginTop: '15px', fontSize: '0.9em', background: 'rgba(255,255,255,0.1)', padding: '10px', borderRadius: '5px', fontStyle: 'italic'}}>
            {language === 'it' 
              ? '💡 Strategia: Usa War Cry per riposizionare pezzi verso il centro o per preparare attacchi. I pezzi scambiati guadagnano mobilità senza esporsi!' 
              : '💡 Strategy: Use War Cry to reposition pieces toward the center or prepare attacks. Swapped pieces gain mobility without exposing themselves!'}
          </p>
        </div>
      </div>
    </div>

    {/* LEVEL SYSTEM - BALANCED */}
    <div className="info-block">
      <h3>📈 {language === 'it' ? 'Sistema di Livelli' : 'Level System'}</h3>
      <p style={{marginBottom: '15px', textAlign: 'center'}}>
        {language === 'it' 
          ? 'Tutti i pezzi iniziano a Livello 1 e possono salire a Livello 2 UNA sola volta.' 
          : 'All pieces start at Level 1 and can level up to Level 2 ONCE.'}
      </p>
      
      <div className="info-cards">
        {/* CAPTURE */}
        <div className="info-card">
          <span className="card-icon">⚔️</span>
          <h4>{language === 'it' ? '1. Cattura' : '1. Capture'}</h4>
          <p style={{textAlign: 'left', fontSize: '0.9em'}}>
            {language === 'it' 
              ? 'Mangi un pezzo nemico. Il pezzo che mangia sale immediatamente a L2.' 
              : 'Capture an enemy piece. The capturing piece immediately levels up to L2.'}
          </p>
        </div>
        
        {/* THRONE CONTROL */}
        <div className="info-card">
          <span className="card-icon">👑</span>
          <h4>{language === 'it' ? '2. Controllo Trono' : '2. Throne Control'}</h4>
          <p style={{textAlign: 'left', fontSize: '0.9em'}}>
            {language === 'it' 
              ? 'Rimani su una casella del Trono per 2 turni consecutivi. Il pezzo sale a L2.' 
              : 'Stay on a Throne square for 2 consecutive turns. The piece levels up to L2.'}
          </p>
        </div>
        
        {/* SUPPORT */}
        <div className="info-card">
          <span className="card-icon">🤝</span>
          <h4>{language === 'it' ? '3. Supporto' : '3. Support'}</h4>
          <p style={{textAlign: 'left', fontSize: '0.9em'}}>
            {language === 'it' 
              ? 'Minacci un pezzo che viene mangiato da un alleato. ENTRAMBI salite a L2!' 
              : 'Threaten a piece that gets captured by an ally. BOTH level up to L2!'}
          </p>
        </div>
      </div>
      
      <div className="info-card" style={{marginTop: '20px', background: 'rgba(102, 126, 234, 0.2)'}}>
        <h4 style={{color: '#ffd700'}}>
          {language === 'it' ? '🤝 Come funziona il Supporto?' : '🤝 How does Support work?'}
        </h4>
        <div style={{textAlign: 'left', lineHeight: '1.6'}}>
          <p style={{marginBottom: '10px'}}>
            {language === 'it' 
              ? 'Se il tuo pezzo A minaccia un pezzo nemico, e il tuo pezzo B lo mangia:' 
              : 'If your piece A threatens an enemy piece, and your piece B captures it:'}
          </p>
          <ul style={{paddingLeft: '20px'}}>
            <li>{language === 'it' ? 'Pezzo B sale a L2 (per la cattura)' : 'Piece B levels up to L2 (for capture)'}</li>
            <li>{language === 'it' ? 'Pezzo A sale a L2 (per il supporto)' : 'Piece A levels up to L2 (for support)'}</li>
          </ul>
          <p style={{marginTop: '10px', fontStyle: 'italic', fontSize: '0.9em'}}>
            {language === 'it' 
              ? 'Esempio: Alfiere minaccia Cavallo → Pedone mangia Cavallo → Entrambi a L2!' 
              : 'Example: Bishop threatens Knight → Pawn captures Knight → Both to L2!'}
          </p>
        </div>
      </div>
    </div>
  </>
)}

{infoSubTab === 'legend' && (
  <div className="info-block">
    <h3>♟️ {t.pieceLegend}</h3>
    <div className="piece-grid" style={{gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))'}}>
      
      {/* PAWN */}
      <div className="piece-card" style={{textAlign: 'left'}}>
        <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
          <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♟️</span>
          <h4 style={{margin: 0}}>{language === 'it' ? 'Pedone' : 'Pawn'}</h4>
        </div>
                         <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
                           <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Come gli scacchi classici - 1 casella avanti, cattura in diagonale' : 'Like classic chess - 1 square forward, diagonal capture'}</p>
                           <p style={{marginBottom: '8px'}}><strong>L2 (Avanzata Tattica):</strong> {language === 'it' ? '1 casella avanti (vuota) OPPURE 1 casella in diagonale (vuota o per catturare). Cattura SOLO in diagonale.' : '1 square forward (empty) OR 1 square diagonally (empty or to capture). Captures ONLY diagonally.'}</p>
                           <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
                             {language === 'it' ? 'Esempio: Pedone bianco in e4 può andare in e5 (solo vuota) O in d5/f5 (vuoti O per catturare). Non può muovere/catturare all\'indietro.' : 'Example: White pawn on e4 can go to e5 (empty only) OR d5/f5 (empty OR to capture). Cannot move/capture backward.'}
                           </p>
                         </div>
      </div>
      
      {/* ROOK */}
      <div className="piece-card" style={{textAlign: 'left'}}>
        <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
          <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♜</span>
          <h4 style={{margin: 0}}>{language === 'it' ? 'Torre' : 'Rook'}</h4>
        </div>
        <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
          <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Movimento ortogonale illimitato (orizzontale e verticale)' : 'Unlimited orthogonal movement (horizontal and vertical)'}</p>
          <p style={{marginBottom: '8px'}}><strong>L2 (Bastione):</strong> {language === 'it' ? 'Una volta per turno può muoversi di 1 casella in diagonale, MA se usa questo movimento non può catturare in quel turno' : 'Once per turn can move 1 square diagonally, BUT if using this move cannot capture that turn'}</p>
          <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
            {language === 'it' ? 'Esempio: Torre in a1 può andare in b2 (diagonale) ma solo per muoversi, non per mangiare. Poi può fare mosse normali.' : 'Example: Rook on a1 can go to b2 (diagonal) but only to move, not to capture. Then can make normal moves.'}
          </p>
        </div>
      </div>
      
      {/* KNIGHT */}
      <div className="piece-card" style={{textAlign: 'left'}}>
        <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
          <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♞</span>
          <h4 style={{margin: 0}}>{language === 'it' ? 'Cavallo' : 'Knight'}</h4>
        </div>
        <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
          <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Salto a L classico (2 caselle in una direzione + 1 perpendicolare)' : 'Classic L-jump (2 squares in one direction + 1 perpendicular)'}</p>
          <p style={{marginBottom: '8px'}}><strong>L2 (Slancio):</strong> {language === 'it' ? 'Dopo una mossa a L normale, può muoversi di 1 casella ortogonalmente in più (solo movimento, no cattura)' : 'After a normal L-move, can move 1 more square orthogonally (movement only, no capture)'}</p>
          <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
            {language === 'it' ? 'Esempio: Cavallo in b1 salta in c3 (mossa a L), poi può muoversi in c4, d3, c2, o b3 (1 ortogonale extra).' : 'Example: Knight on b1 jumps to c3 (L-move), then can move to c4, d3, c2, or b3 (1 orthogonal extra).'}
          </p>
        </div>
      </div>
      
      {/* BISHOP */}
      <div className="piece-card" style={{textAlign: 'left'}}>
        <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
          <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♝</span>
          <h4 style={{margin: 0}}>{language === 'it' ? 'Alfiere' : 'Bishop'}</h4>
        </div>
        <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
          <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Movimento diagonale illimitato' : 'Unlimited diagonal movement'}</p>
          <p style={{marginBottom: '8px'}}><strong>L2 (Passaggio):</strong> {language === 'it' ? 'Può saltare ESATTAMENTE 1 pezzo alleato durante il movimento, ma non può catturare attraversando. La destinazione deve essere vuota.' : 'Can jump EXACTLY 1 allied piece during movement, but cannot capture through it. Destination must be empty.'}</p>
          <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
            {language === 'it' ? 'Esempio: Alfiere in c1 con un pedone in d2 può "saltare" il pedone e andare in e3, f4, ecc. Non può mangiare in e3 attraverso il pedone.' : 'Example: Bishop on c1 with a pawn on d2 can "jump" the pawn and go to e3, f4, etc. Cannot capture on e3 through the pawn.'}
          </p>
        </div>
      </div>
      
      {/* QUEEN */}
      <div className="piece-card" style={{textAlign: 'left'}}>
        <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
          <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♛</span>
          <h4 style={{margin: 0}}>{language === 'it' ? 'Regina' : 'Queen'}</h4>
        </div>
        <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
          <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Tutti i movimenti (ortogonale + diagonale) illimitati' : 'All movements (orthogonal + diagonal) unlimited'}</p>
          <p style={{marginBottom: '8px'}}><strong>L2 (Supremazia):</strong> {language === 'it' ? 'Se la Regina è su una casella del Trono, quella casella conta come DOPPIA per il controllo del Trono' : 'If the Queen is on a Throne square, that square counts as DOUBLE for Throne control'}</p>
          <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
            {language === 'it' ? 'Esempio: Regina L2 in d4 conta come 2 caselle. Se controlli anche d5 ed e4 (3 caselle totali), ne conti in realtà 4!' : 'Example: L2 Queen on d4 counts as 2 squares. If you also control d5 and e4 (3 total), you actually count 4!'}
          </p>
        </div>
      </div>
      
      {/* KING */}
      <div className="piece-card" style={{textAlign: 'left'}}>
        <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
          <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♚</span>
          <h4 style={{margin: 0}}>{language === 'it' ? 'Re' : 'King'}</h4>
        </div>
        <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
          <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? '1 casella in qualsiasi direzione' : '1 square in any direction'}</p>
          <p style={{marginBottom: '8px'}}><strong>L2 (Presenza Regale):</strong> {language === 'it' ? 'Una SOLA volta per partita può muoversi di 2 caselle in linea retta (ortogonale o diagonale). Se usa questa abilità, non può attivare War Cry nella stessa partita!' : 'Only ONCE per game can move 2 squares in a straight line (orthogonal or diagonal). If using this ability, cannot activate War Cry in the same game!'}</p>
          <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
            {language === 'it' ? 'Esempio: Re in e1 può muoversi in e3 (2 avanti), c3 (2 diagonale), c1 (2 laterale), ecc. Una sola volta per tutta la partita!' : 'Example: King on e1 can move to e3 (2 forward), c3 (2 diagonal), c1 (2 sideways), etc. Only once per entire game!'}
          </p>
        </div>
      </div>
      
    </div>
  </div>
)}
            </div>
          </div>
        </div>
  );
}

  // Render PvE difficulty selection screen
  if (screen === 'pve-difficulty') {
    return (
      <div className="game-container menu-screen">
        {/* Header Professionale */}
        <div className="menu-header">
          <div className="logo-section">
            <span className="logo-icon">👑</span>
            <h1 className="game-title">{t.title}</h1>
          </div>
          <button onClick={() => setScreen('menu')} className="btn-simple" title={language === 'it' ? 'Indietro' : 'Back'}>
            ← Back
          </button>
        </div>

        {/* Sezione Selezione AI */}
        <div className="game-modes-section">
          <h2 className="section-title">
            🤖 {language === 'it' ? 'Seleziona il tuo avversario' : 'Select Your Opponent'}
          </h2>
          
          <div className="mode-cards ai-cards">
            {DIFFICULTIES.map(diff => (
              <button
                key={diff}
                onClick={() => setDifficulty(diff)}
                className={`mode-card ai-card ${difficulty === diff ? 'active' : ''}`}
              >
                <div className="mode-icon-wrapper ai-avatar">
                  <span className="mode-icon">{getAIAvatar(diff)}</span>
                </div>
                <div className="mode-content">
                  <h3>{getDifficultyLabel(diff, language)}</h3>
                  <p className="ai-description">
                    {diff === 'insecure' && (language === 'it' ? 'Principiante insicuro' : 'Insecure Beginner')}
                    {diff === 'buddy' && (language === 'it' ? 'Amico divertente' : 'Funny Buddy')}
                    {diff === 'optimus' && (language === 'it' ? 'Macchina fredda' : 'Cold Machine')}
                    {diff === 'knowitall' && (language === 'it' ? 'Esperto arrogante' : 'Arrogant Expert')}
                  </p>
                </div>
                {difficulty === diff && (
                  <div className="selected-indicator">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffd700" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* Preview Selezione */}
          <div className="selection-preview">
            <div className="preview-card">
              <span className="preview-label">{language === 'it' ? 'Avversario selezionato' : 'Selected Opponent'}</span>
              <div className="preview-content">
                <span className="preview-avatar">{getAIAvatar(difficulty)}</span>
                <span className="preview-name">{getDifficultyLabel(difficulty, language)}</span>
              </div>
            </div>
          </div>

          {/* INIZIA PARTITA */}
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

  // Render EvE difficulty selection screen
  if (screen === 'eve-difficulty') {
    return (
      <div className="game-container menu-screen">
        {/* Header Professionale */}
        <div className="menu-header">
          <div className="logo-section">
            <span className="logo-icon">👑</span>
            <h1 className="game-title">{t.title}</h1>
          </div>
          <button onClick={() => setScreen('menu')} className="btn-simple" title={language === 'it' ? 'Indietro' : 'Back'}>
            ← Back
          </button>
        </div>

        {/* Sezione Selezione AI vs AI */}
        <div className="game-modes-section">
          <h2 className="section-title">
            ⚔️ {language === 'it' ? 'Configura lo Scontro' : 'Configure the Battle'}
          </h2>

          <div className="eve-config">
            {/* White AI */}
            <div className="eve-side">
              <h3 className="eve-side-title">⚪ {language === 'it' ? 'Bianco' : 'White'}</h3>
              <div className="ai-selector">
                {DIFFICULTIES.map(diff => (
                  <button
                    key={`white-${diff}`}
                    onClick={() => setDifficultyWhite(diff)}
                    className={`ai-option ${difficultyWhite === diff ? 'active' : ''}`}
                  >
                    <span className="ai-option-avatar">{getAIAvatar(diff)}</span>
                    <span className="ai-option-name">{getDifficultyLabel(diff, language)}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* VS */}
            <div className="eve-vs">
              <span className="vs-badge">VS</span>
            </div>

            {/* Black AI */}
            <div className="eve-side">
              <h3 className="eve-side-title">⚫ {language === 'it' ? 'Nero' : 'Black'}</h3>
              <div className="ai-selector">
                {DIFFICULTIES.map(diff => (
                  <button
                    key={`black-${diff}`}
                    onClick={() => setDifficultyBlack(diff)}
                    className={`ai-option ${difficultyBlack === diff ? 'active' : ''}`}
                  >
                    <span className="ai-option-avatar">{getAIAvatar(diff)}</span>
                    <span className="ai-option-name">{getDifficultyLabel(diff, language)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Matchup Preview */}
          <div className="selection-preview">
            <div className="preview-card matchup-card">
              <span className="preview-label">{language === 'it' ? 'Scontro' : 'Matchup'}</span>
              <div className="matchup-display">
                <div className="matchup-team">
                  <span className="matchup-avatar">{getAIAvatar(difficultyWhite)}</span>
                  <span className="matchup-name">{getDifficultyLabel(difficultyWhite, language)}</span>
                </div>
                <span className="vs-divider">VS</span>
                <div className="matchup-team">
                  <span className="matchup-avatar">{getAIAvatar(difficultyBlack)}</span>
                  <span className="matchup-name">{getDifficultyLabel(difficultyBlack, language)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* INIZIA PARTITA */}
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

  // Render coin flip screen
  if (screen === 'coinflip') {
    return (
      <div className="game-container">
        <CoinFlip onComplete={handleCoinFlipComplete} />
      </div>
    );
  }

  // Replay functions
  // const getGameStateAtMove = (moveIndex: number) => {
  //   if (moveIndex <= 0) return initializeGame();
  //   
  //   let currentGame = initializeGame();
  //   currentGame.mode = game.mode;
  //   currentGame.playerRole = game.playerRole;
  //   currentGame.language = game.language;
  //   currentGame.difficulty = game.difficulty;
  //   
  //   for (let i = 0; i < Math.min(moveIndex, game.moveHistory.length); i++) {
  //     const move = game.moveHistory[i];
  //     currentGame = makeMove(currentGame, move.from, move.to);
  //   }
  //   
  //   return currentGame;
  // };

  // Simple replay functions
  const startReplay = () => {
    setVictoryOverlayClosed(true);
    setIsReplayMode(true);
    setReplayMoveIndex(0);
    setIsReplaying(false);
  };

  /*
  const handleReplayBack = () => {
    if (replayMoveIndex > 0) {
      setReplayMoveIndex(prev => prev - 1);
    }
    if (isReplaying) {
      setIsReplaying(false);
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
    }
  };

  const handleReplayForward = () => {
    if (replayMoveIndex < (game.moveHistory?.length || 0) - 1) {
      setReplayMoveIndex(prev => prev + 1);
    }
    if (isReplaying) {
      setIsReplaying(false);
    }
  };

  const handleReplayPlay = () => {
    setIsReplaying(!isReplaying);
  };
  */

  /*
  const exitReplayMode = () => {
    setIsReplayMode(false);
    setReplayMoveIndex(0);
    setIsReplaying(false);
  };
  */

  // Get current board state for replay
  const getGameAtMove = (moveIndex: number) => {
    if (moveIndex <= 0 || game.moveHistory.length === 0) {
      const initialGame = initializeGame();
      initialGame.mode = game.mode;
      initialGame.playerRole = game.playerRole;
      initialGame.language = game.language;
      initialGame.difficulty = game.difficulty;
      return initialGame;
    }
    
    let currentGame = initializeGame();
    currentGame.mode = game.mode;
    currentGame.playerRole = game.playerRole;
    currentGame.language = game.language;
    currentGame.difficulty = game.difficulty;
    
    for (let i = 0; i < Math.min(moveIndex, game.moveHistory.length); i++) {
      const move = game.moveHistory[i];
      currentGame = makeMove(currentGame, move.from, move.to);
    }
    
    return currentGame;
  };

  const displayGame = isReplayMode ? getGameAtMove(replayMoveIndex) : game;

  // Render game screen
  return (
    <div className="game-container game-screen">
      {/* Top Navigation Bar - Professional Style */}
      <div className="game-header">
        <button onClick={resetGame} className="btn-header" title={t.mainMenu}>
          MENU
        </button>
        
        <div className="header-center">
          <div className="game-logo-small">
            <span className="logo-icon-small">👑</span>
            <span className="game-title-small">{t.title}</span>
          </div>
        </div>
        
        <div className="header-right-buttons">
          <button onClick={() => { setActiveTab('rules'); setShowGameInfo(true); }} className="btn-header" title={language === 'it' ? 'Info' : 'Info'}>
            INFO
          </button>
          <button onClick={() => setShowOptions(true)} className="btn-header" title={language === 'it' ? 'Opzioni' : 'Options'}>
            {language === 'it' ? 'OPZIONI' : 'OPTIONS'}
          </button>
        </div>
      </div>

        {/* Main Game Area */}
        <div className="game-main-area">
          {/* Unified container for board + side panels */}
          <div className="game-play-container">
            {/* Left Side - AI Avatar */}
            {game.mode === 'eve' ? (
              // EvE Mode: Show White AI on the left
              <div className="ai-panel left-panel">
              <div className="ai-speech-container">
                {whiteCommentary && (
                  <div className="ai-speech-bubble">
                    <p className="ai-comment">{whiteCommentary}</p>
                  </div>
                )}
              </div>
              <div className="ai-avatar-container">
                <div className="ai-avatar">
                  {getAIAvatar(difficultyWhite)}
                </div>
                <div className="ai-name-badge">
                  ⚪ {getDifficultyLabel(difficultyWhite, language)}
                </div>
              </div>
            </div>
          ) : (
            // PvE Mode: Show opponent AI on the left (existing behavior)
            showAIAvatar && currentAIInfo && (
              <div className="ai-panel left-panel">
                <div className="ai-speech-container">
                  {(game.playerRole === 'white' ? blackCommentary : whiteCommentary) && (
                    <div className="ai-speech-bubble">
                      <p className="ai-comment">{game.playerRole === 'white' ? blackCommentary : whiteCommentary}</p>
                    </div>
                  )}
                </div>
                <div className="ai-avatar-container">
                  <div className="ai-avatar">
                    {getAIAvatar(currentAIInfo.difficulty)}
                  </div>
                  <div className="ai-name-badge">
                    {getDifficultyLabel(currentAIInfo.difficulty, language)}
                  </div>
                </div>
              </div>
            )
          )}
          
          {/* Center - Chess Board */}
          <div className="board-area">
            <div className="board-wrapper">
              
              {/* FIXED TOP SLOT: Throne Indicators */}
              <div className="board-top-section">
                {getThroneIndicator()}
              </div>
              
              <div className="board-container">
                {/* Coordinate superiori (a-h) */}
                <div className="board-coordinates-top">
                  {['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((letter, index) => (
                    <div key={letter} className="coordinate-label">
                      {game.isBoardFlipped ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'][index] : letter}
                    </div>
                  ))}
                </div>
                
                <div className="board-with-coords">
                  {/* Coordinate sinistra (8-1) */}
                  <div className="board-coordinates-left">
                    {[8, 7, 6, 5, 4, 3, 2, 1].map((num, index) => (
                      <div key={num} className="coordinate-label">
                        {game.isBoardFlipped ? [1, 2, 3, 4, 5, 6, 7, 8][index] : num}
                      </div>
                    ))}
                  </div>
                  
                  {/* Scacchiera */}
                  <div className="board">
                    {(displayGame.isBoardFlipped 
                      ? [...displayGame.board].reverse()
                      : displayGame.board
                    ).map((row, rowIndex) => (
                      <div key={rowIndex} className="board-row">
                        {row.map((square, colIndex) => {
                          const actualRow = displayGame.isBoardFlipped ? 7 - rowIndex : rowIndex;
                          const moveInfo = getMoveInfo(rowIndex, colIndex);
                          return (
                            <Square
                              key={`${rowIndex}-${colIndex}`}
                              position={square.position}
                              piece={square.piece}
                              isLight={(actualRow + colIndex) % 2 === 0}
                              isValidMove={isReplayMode ? false : moveInfo.isValidMove}
                              isL2Move={isReplayMode ? false : moveInfo.isL2Move}
                              isPawnL2Move={isReplayMode ? false : moveInfo.isPawnL2Move}
                              isWarCrySwap={isReplayMode ? false : moveInfo.isWarCrySwap}
                              isSwapWithAlly={isReplayMode ? false : moveInfo.isSwapWithAlly}
                              l2AbilityType={isReplayMode ? undefined : moveInfo.l2AbilityType}
                              isSelected={isReplayMode ? false : isSelected(rowIndex, colIndex)}
                              isThrone={isThroneSquare(square.position)}
                              throneClass={isReplayMode ? '' : getThroneClass(rowIndex, colIndex)}
                              lastMovePosition={isReplayMode ? null : isLastMove(rowIndex, colIndex)}
                              isWarCryActive={isReplayMode ? false : isPieceUnderWarCry(square.piece)}
                              onClick={isReplayMode ? () => {} : () => handleSquareClick(rowIndex, colIndex)}
                              lightColor={boardTheme.lightSquare}
                              darkColor={boardTheme.darkSquare}
                              selectedColor={boardTheme.selectedSquare}
                              selectedBorder={boardTheme.selectedBorder}
                              throneGlow={boardTheme.throneGlow}
                              throneBorder={boardTheme.throneBorder}
                            />
                          );
                        })}
                      </div>
                    ))}
                    <div className="throne-crown">👑</div>
                  </div>
                  
                  {/* Coordinate destra (8-1) */}
                  <div className="board-coordinates-right">
                    {[8, 7, 6, 5, 4, 3, 2, 1].map((num, index) => (
                      <div key={num} className="coordinate-label">
                        {game.isBoardFlipped ? [1, 2, 3, 4, 5, 6, 7, 8][index] : num}
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Coordinate inferiori (a-h) */}
                <div className="board-coordinates-bottom">
                  {['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((letter, index) => (
                    <div key={letter} className="coordinate-label">
                      {game.isBoardFlipped ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'][index] : letter}
                    </div>
                  ))}
                </div>
              </div>
              
              {/* FIXED BOTTOM SLOT: Replay Controls */}
              <div className="board-bottom-section">
                {isReplayMode ? (
                  <div className="replay-controls-below-board professional">
                    <span className="replay-label">REPLAY CONTROL</span>
                    <div className="replay-actions">
                      <button 
                        onClick={handleReplayBack}
                        className="replay-btn-small"
                        disabled={replayMoveIndex <= 0}
                        title={language === 'it' ? 'Indietro' : 'Back'}
                      >
                        ⏪
                      </button>
                      <button 
                        onClick={handleReplayPlay}
                        className="replay-btn-small play-pause"
                        title={isReplaying ? (language === 'it' ? 'Pausa' : 'Pause') : (language === 'it' ? 'Riproduci' : 'Play')}
                      >
                        {isReplaying ? '⏸' : '▶'}
                      </button>
                      <button 
                        onClick={handleReplayForward}
                        className="replay-btn-small"
                        disabled={replayMoveIndex >= (game?.moveHistory?.length || 0) - 1}
                        title={language === 'it' ? 'Avanti' : 'Forward'}
                      >
                        ⏩
                      </button>
                    </div>
                    <span className="replay-info">
                      {language === 'it' ? 'Mossa' : 'Move'}: {Math.floor(replayMoveIndex / 2) + 1}/{Math.ceil((game?.moveHistory?.length || 0) / 2)}
                    </span>
                  </div>
                ) : (
                  <div className="turn-badge-bottom">
                    {getTurnIndicator()}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Side - Black AI (EvE) or War Cry (PvP/PvE) */}

          {/* Right Side - Black AI (EvE) or War Cry (PvP/PvE) */}
        {game.mode === 'eve' ? (
          // EvE Mode: Show Black AI on the right
          <div className="ai-panel right-panel">
            <div className="ai-speech-container">
              {blackCommentary && (
                <div className="ai-speech-bubble">
                  <p className="ai-comment">{blackCommentary}</p>
                </div>
              )}
            </div>
            <div className="ai-avatar-container">
              <div className="ai-avatar">
                {getAIAvatar(difficultyBlack)}
              </div>
              <div className="ai-name-badge">
                ⚫ {getDifficultyLabel(difficultyBlack, language)}
              </div>
            </div>
          </div>
        ) : (
          // PvP/PvE Mode: Show War Cry panel (existing behavior)
          <div className="war-cry-panel right-panel">
            <button 
              onClick={handleWarCry} 
              disabled={
                game.warCryUsed[game.currentPlayer] || 
                game.gameState !== 'playing' ||
                game.isThinking ||
                (game.mode === 'pve' && game.currentPlayer !== game.playerRole)
              }
              className="war-cry-btn"
            >
              {game.warCryUsed[game.currentPlayer] ? t.warCryUsed : t.warCryAvailable}
            </button>
            <p className="war-cry-desc">{t.warCryDesc}</p>
          </div>
        )}
          </div> {/* End game-play-container */}
      </div>
      
      {/* Game Info Modal */}
      {showGameInfo && (
        <div className="modal-overlay" onClick={() => setShowGameInfo(false)}>
          <div className="modal-card info-modal-content" onClick={(e) => e.stopPropagation()}>
            <button 
              onClick={() => setShowGameInfo(false)} 
              className="btn-close-simple"
              title={language === 'it' ? 'Chiudi' : 'Close'}
            >
              CLOSE
            </button>
            <div className="info-section-header">
              <h2>{language === 'it' ? 'Informazioni di Gioco' : 'Game Information'}</h2>
            </div>
            <div className="info-tabs">
              <button 
                onClick={() => setActiveTab('rules')} 
                className={`info-tab ${activeTab === 'rules' ? 'active' : ''}`}
              >
                {language === 'it' ? 'Regole' : 'Rules'}
              </button>
              <button 
                onClick={() => setActiveTab('legend')} 
                className={`info-tab ${activeTab === 'legend' ? 'active' : ''}`}
              >
                {language === 'it' ? 'Legenda' : 'Legend'}
              </button>
            </div>
            <div className="info-content">
{activeTab === 'rules' && (
                <>
                  <div className="info-block">
                    <h3>🏆 {language === 'it' ? 'Obiettivi di Vittoria' : 'Victory Objectives'}</h3>
                    <p style={{marginBottom: '20px', textAlign: 'center', opacity: 0.9}}>
                      {language === 'it' 
                        ? 'Ci sono due modi per vincere la partita. Scegli la strategia che preferisci!' 
                        : 'There are two ways to win the game. Choose the strategy you prefer!'}
                    </p>
                    
                    <div className="info-cards">
                      <div className="info-card">
                        <span className="card-icon">👑</span>
                        <h4>{language === 'it' ? 'Conquista del Trono' : 'Throne Conquest'}</h4>
                        <div style={{textAlign: 'left', lineHeight: '1.6'}}>
                          <p style={{marginBottom: '12px'}}>
                            {language === 'it' 
                              ? 'Controlla 3 o più caselle del Trono per 2 turni consecutivi.' 
                              : 'Control 3 or more Throne squares for 2 consecutive turns.'}
                          </p>
                          
                          <p style={{fontWeight: 'bold', color: '#ffd700', marginTop: '12px'}}>
                            {language === 'it' ? 'Il Trono (4 caselle centrali):' : 'The Throne (4 central squares):'}
                          </p>
                          <p style={{fontSize: '0.9em', marginTop: '5px'}}>d4, d5, e4, e5</p>
                          
                          <p style={{fontWeight: 'bold', color: '#4ecdc4', marginTop: '12px'}}>
                            {language === 'it' ? 'Come controllare:' : 'How to control:'}
                          </p>
                          <ul style={{paddingLeft: '18px', fontSize: '0.9em', marginTop: '5px'}}>
                            <li>{language === 'it' ? 'Metti un pezzo sulla casella' : 'Place a piece on the square'}</li>
                            <li>{language === 'it' ? 'Oppure minaccia la casella (solo tu)' : 'Or threaten it (only you)'}</li>
                          </ul>
                          
                          <p style={{fontWeight: 'bold', color: '#ff6b6b', marginTop: '12px'}}>
                            {language === 'it' ? '⚠️ Caselle Contese' : '⚠️ Contested Squares'}
                          </p>
                          <p style={{fontSize: '0.85em', marginTop: '5px'}}>
                            {language === 'it' 
                              ? 'Se entrambi minacciano = non conta per nessuno!' 
                              : 'If both threaten = counts for neither!'}
                          </p>
                          
                          <p style={{fontWeight: 'bold', color: '#ffd93d', marginTop: '12px'}}>
                            {language === 'it' ? 'Contatore: 0 → 1 → 2' : 'Counter: 0 → 1 → 2'}
                          </p>
                          <p style={{fontSize: '0.85em', marginTop: '5px'}}>
                            {language === 'it' 
                              ? '3+ caselle: +1 | <3 caselle: -1 | Non si resetta!' 
                              : '3+ squares: +1 | <3 squares: -1 | Doesn\'t reset!'}
                          </p>
                        </div>
                      </div>
                      
                      <div className="info-card">
                        <span className="card-icon">⚔️</span>
                        <h4>{language === 'it' ? 'Regicidio' : 'Regicide'}</h4>
                        <div style={{textAlign: 'left', lineHeight: '1.6'}}>
                          <p style={{marginBottom: '12px'}}>
                            {language === 'it' 
                              ? 'Cattura il Re avversario come un pezzo normale.' 
                              : 'Capture the enemy King like a normal piece.'}
                          </p>
                          
                          <p style={{fontWeight: 'bold', color: '#ff6b6b', marginTop: '12px'}}>
                            {language === 'it' ? 'Niente "Scacco Matto"!' : 'No "Checkmate"!'}
                          </p>
                          <p style={{fontSize: '0.9em', marginTop: '5px'}}>
                            {language === 'it' 
                              ? 'Il Re può essere mangiato come qualsiasi altro pezzo. Non c\'è avviso di scacco.' 
                              : 'The King can be captured like any other piece. There is no check warning.'}
                          </p>
                          
                          <p style={{fontWeight: 'bold', color: '#ffd700', marginTop: '12px'}}>
                            {language === 'it' ? 'Strategia Consigliata:' : 'Recommended Strategy:'}
                          </p>
                          <ul style={{paddingLeft: '18px', fontSize: '0.9em', marginTop: '5px'}}>
                            <li>{language === 'it' ? 'Avvicina pezzi al Re nemico' : 'Move pieces near enemy King'}</li>
                            <li>{language === 'it' ? 'Usa War Cry per attacchi veloci' : 'Use War Cry for fast attacks'}</li>
                            <li>{language === 'it' ? 'Proteggi sempre il tuo Re!' : 'Always protect your King!'}</li>
                          </ul>
                          
                          <p style={{fontWeight: 'bold', color: '#4ecdc4', marginTop: '12px'}}>
                            {language === 'it' ? 'Vantaggi:' : 'Advantages:'}
                          </p>
                          <p style={{fontSize: '0.85em', marginTop: '5px'}}>
                            {language === 'it' 
                              ? 'Vittoria immediata, non devi aspettare i turni del Trono.' 
                              : 'Immediate win, no need to wait for Throne turns.'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="info-block">
                    <h3>📢 {language === 'it' ? 'Grido di Guerra' : 'War Cry'}</h3>
                    <div className="info-card" style={{maxWidth: '100%', background: 'rgba(102, 126, 234, 0.2)'}}>
                      <span className="card-icon">⚡</span>
                      <h4>{language === 'it' ? 'Potere Speciale del Re (1x per partita)' : 'King\'s Special Power (1x per game)'}</h4>
                      <div style={{textAlign: 'left', lineHeight: '1.6'}}>
                        <p style={{marginBottom: '12px'}}>
                          {language === 'it' 
                            ? 'Il Re può attivare questo potere all\'INIZIO del suo turno, se NON è minacciato.' 
                            : 'The King can activate this power at the START of his turn, if NOT threatened.'}
                        </p>
                        
                        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '15px'}}>
                          <div>
                            <p style={{fontWeight: 'bold', color: '#ffd700'}}>
                              {language === 'it' ? '✅ Effetto:' : '✅ Effect:'}
                            </p>
                            <ul style={{paddingLeft: '18px', fontSize: '0.9em', marginTop: '5px'}}>
                              <li>{language === 'it' ? 'Pezzi adiacenti al Re' : 'Pieces adjacent to King'}</li>
                              <li>{language === 'it' ? '+1 movimento ortogonale' : '+1 orthogonal movement'}</li>
                              <li>{language === 'it' ? '(su/giù/sinistra/destra)' : '(up/down/left/right)'}</li>
                            </ul>
                          </div>
                          <div>
                            <p style={{fontWeight: 'bold', color: '#ff6b6b'}}>
                              {language === 'it' ? '❌ Limitazioni:' : '❌ Limitations:'}
                            </p>
                            <ul style={{paddingLeft: '18px', fontSize: '0.9em', marginTop: '5px'}}>
                              <li>{language === 'it' ? 'Solo 1 volta per partita' : 'Only 1 time per game'}</li>
                              <li>{language === 'it' ? 'Il Re NON si muove' : 'King does NOT move'}</li>
                              <li>{language === 'it' ? 'No cattura con extra' : 'No capture with extra'}</li>
                            </ul>
                          </div>
                        </div>
                        
                        <p style={{marginTop: '15px', fontSize: '0.9em', background: 'rgba(255,255,255,0.1)', padding: '10px', borderRadius: '5px', fontStyle: 'italic'}}>
                          {language === 'it' 
                            ? '💡 Consiglio: Usalo per attacchi sorpresa o per fuggire da situazioni pericolose!' 
                            : '💡 Tip: Use it for surprise attacks or to escape dangerous situations!'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="info-block">
                    <h3>📈 {language === 'it' ? 'Sistema di Livelli' : 'Level System'}</h3>
                    <p style={{marginBottom: '15px', textAlign: 'center'}}>
                      {language === 'it' 
                        ? 'Tutti i pezzi iniziano a Livello 1 e possono salire a Livello 2 UNA sola volta.' 
                        : 'All pieces start at Level 1 and can level up to Level 2 ONCE.'}
                    </p>
                    
                    <div className="info-cards">
                      <div className="info-card">
                        <span className="card-icon">⚔️</span>
                        <h4>{language === 'it' ? '1. Cattura' : '1. Capture'}</h4>
                        <p style={{textAlign: 'left', fontSize: '0.9em'}}>
                          {language === 'it' 
                            ? 'Mangi un pezzo nemico. Il pezzo che mangia sale immediatamente a L2.' 
                            : 'Capture an enemy piece. The capturing piece immediately levels up to L2.'}
                        </p>
                      </div>
                      
                      <div className="info-card">
                        <span className="card-icon">👑</span>
                        <h4>{language === 'it' ? '2. Controllo Trono' : '2. Throne Control'}</h4>
                        <p style={{textAlign: 'left', fontSize: '0.9em'}}>
                          {language === 'it' 
                            ? 'Rimani su una casella del Trono per 2 turni consecutivi. Il pezzo sale a L2.' 
                            : 'Stay on a Throne square for 2 consecutive turns. The piece levels up to L2.'}
                        </p>
                      </div>
                      
                      <div className="info-card">
                        <span className="card-icon">🤝</span>
                        <h4>{language === 'it' ? '3. Supporto' : '3. Support'}</h4>
                        <p style={{textAlign: 'left', fontSize: '0.9em'}}>
                          {language === 'it' 
                            ? 'Minacci un pezzo che viene mangiato da un alleato. ENTRAMBI salite a L2!' 
                            : 'Threaten a piece that gets captured by an ally. BOTH level up to L2!'}
                        </p>
                      </div>
                    </div>
                    
                    <div className="info-card" style={{marginTop: '20px', background: 'rgba(102, 126, 234, 0.2)'}}>
                      <h4 style={{color: '#ffd700'}}>
                        {language === 'it' ? '🤝 Come funziona il Supporto?' : '🤝 How does Support work?'}
                      </h4>
                      <div style={{textAlign: 'left', lineHeight: '1.6'}}>
                        <p style={{marginBottom: '10px'}}>
                          {language === 'it' 
                            ? 'Se il tuo pezzo A minaccia un pezzo nemico, e il tuo pezzo B lo mangia:' 
                            : 'If your piece A threatens an enemy piece, and your piece B captures it:'}
                        </p>
                        <ul style={{paddingLeft: '20px'}}>
                          <li>{language === 'it' ? 'Pezzo B sale a L2 (per la cattura)' : 'Piece B levels up to L2 (for capture)'}</li>
                          <li>{language === 'it' ? 'Pezzo A sale a L2 (per il supporto)' : 'Piece A levels up to L2 (for support)'}</li>
                        </ul>
                        <p style={{marginTop: '10px', fontStyle: 'italic', fontSize: '0.9em'}}>
                          {language === 'it' 
                            ? 'Esempio: Alfiere minaccia Cavallo → Pedone mangia Cavallo → Entrambi a L2!' 
                            : 'Example: Bishop threatens Knight → Pawn captures Knight → Both to L2!'}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}
              {activeTab === 'legend' && (
                <div className="info-block">
                  <h3>♟️ {t.pieceLegend}</h3>
                  <div className="piece-grid" style={{gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))'}}>
                    
                    {/* PAWN */}
                    <div className="piece-card" style={{textAlign: 'left'}}>
                      <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
                        <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♟️</span>
                        <h4 style={{margin: 0}}>{language === 'it' ? 'Pedone' : 'Pawn'}</h4>
                      </div>
                       <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
                         <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Come gli scacchi classici - 1 casella avanti, cattura in diagonale' : 'Like classic chess - 1 square forward, diagonal capture'}</p>
                         <p style={{marginBottom: '8px'}}><strong>L2 (Avanzata Tattica):</strong> {language === 'it' ? '1 casella avanti (vuota) OPPURE 1 casella in diagonale (vuota o per catturare). Cattura SOLO in diagonale.' : '1 square forward (empty) OR 1 square diagonally (empty or to capture). Captures ONLY diagonally.'}</p>
                         <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
                           {language === 'it' ? 'Esempio: Pedone bianco in e4 può andare in e5 (solo vuota) O in d5/f5 (vuoti O per catturare). Non può muovere/catturare all\'indietro.' : 'Example: White pawn on e4 can go to e5 (empty only) OR d5/f5 (empty OR to capture). Cannot move/capture backward.'}
                         </p>
                       </div>
                    </div>
                    
                    {/* ROOK */}
                    <div className="piece-card" style={{textAlign: 'left'}}>
                      <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
                        <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♜</span>
                        <h4 style={{margin: 0}}>{language === 'it' ? 'Torre' : 'Rook'}</h4>
                      </div>
                      <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
                        <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Movimento ortogonale illimitato (orizzontale e verticale)' : 'Unlimited orthogonal movement (horizontal and vertical)'}</p>
                        <p style={{marginBottom: '8px'}}><strong>L2 (Bastione):</strong> {language === 'it' ? 'Una volta per turno può muoversi di 1 casella in diagonale, MA se usa questo movimento non può catturare in quel turno' : 'Once per turn can move 1 square diagonally, BUT if using this move cannot capture that turn'}</p>
                        <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
                          {language === 'it' ? 'Esempio: Torre in a1 può andare in b2 (diagonale) ma solo per muoversi, non per mangiare. Poi può fare mosse normali.' : 'Example: Rook on a1 can go to b2 (diagonal) but only to move, not to capture. Then can make normal moves.'}
                        </p>
                      </div>
                    </div>
                    
                    {/* KNIGHT */}
                    <div className="piece-card" style={{textAlign: 'left'}}>
                      <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
                        <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♞</span>
                        <h4 style={{margin: 0}}>{language === 'it' ? 'Cavallo' : 'Knight'}</h4>
                      </div>
                      <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
                        <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Salto a L classico (2 caselle in una direzione + 1 perpendicolare)' : 'Classic L-jump (2 squares in one direction + 1 perpendicular)'}</p>
                        <p style={{marginBottom: '8px'}}><strong>L2 (Slancio):</strong> {language === 'it' ? 'Dopo una mossa a L normale, può muoversi di 1 casella ortogonalmente in più (solo movimento, no cattura)' : 'After a normal L-move, can move 1 more square orthogonally (movement only, no capture)'}</p>
                        <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
                          {language === 'it' ? 'Esempio: Cavallo in b1 salta in c3 (mossa a L), poi può muoversi in c4, d3, c2, o b3 (1 ortogonale extra).' : 'Example: Knight on b1 jumps to c3 (L-move), then can move to c4, d3, c2, or b3 (1 orthogonal extra).'}
                        </p>
                      </div>
                    </div>
                    
                    {/* BISHOP */}
                    <div className="piece-card" style={{textAlign: 'left'}}>
                      <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
                        <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♝</span>
                        <h4 style={{margin: 0}}>{language === 'it' ? 'Alfiere' : 'Bishop'}</h4>
                      </div>
                      <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
                        <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Movimento diagonale illimitato' : 'Unlimited diagonal movement'}</p>
                        <p style={{marginBottom: '8px'}}><strong>L2 (Passaggio):</strong> {language === 'it' ? 'Può saltare ESATTAMENTE 1 pezzo alleato durante il movimento, ma non può catturare attraversando. La destinazione deve essere vuota.' : 'Can jump EXACTLY 1 allied piece during movement, but cannot capture through it. Destination must be empty.'}</p>
                        <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
                          {language === 'it' ? 'Esempio: Alfiere in c1 con un pedone in d2 può "saltare" il pedone e andare in e3, f4, ecc. Non può mangiare in e3 attraverso il pedone.' : 'Example: Bishop on c1 with a pawn on d2 can "jump" the pawn and go to e3, f4, etc. Cannot capture on e3 through the pawn.'}
                        </p>
                      </div>
                    </div>
                    
                    {/* QUEEN */}
                    <div className="piece-card" style={{textAlign: 'left'}}>
                      <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
                        <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♛</span>
                        <h4 style={{margin: 0}}>{language === 'it' ? 'Regina' : 'Queen'}</h4>
                      </div>
                      <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
                        <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? 'Tutti i movimenti (ortogonale + diagonale) illimitati' : 'All movements (orthogonal + diagonal) unlimited'}</p>
                        <p style={{marginBottom: '8px'}}><strong>L2 (Supremazia):</strong> {language === 'it' ? 'Se la Regina è su una casella del Trono, quella casella conta come DOPPIA per il controllo del Trono' : 'If the Queen is on a Throne square, that square counts as DOUBLE for Throne control'}</p>
                        <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
                          {language === 'it' ? 'Esempio: Regina L2 in d4 conta come 2 caselle. Se controlli anche d5 ed e4 (3 caselle totali), ne conti in realtà 4!' : 'Example: L2 Queen on d4 counts as 2 squares. If you also control d5 and e4 (3 total), you actually count 4!'}
                        </p>
                      </div>
                    </div>
                    
                    {/* KING */}
                    <div className="piece-card" style={{textAlign: 'left'}}>
                      <div style={{display: 'flex', alignItems: 'center', marginBottom: '10px'}}>
                        <span className="piece-icon" style={{fontSize: '2rem', marginRight: '10px'}}>♚</span>
                        <h4 style={{margin: 0}}>{language === 'it' ? 'Re' : 'King'}</h4>
                      </div>
                      <div style={{fontSize: '0.9em', lineHeight: '1.5'}}>
                        <p style={{marginBottom: '8px'}}><strong>L1:</strong> {language === 'it' ? '1 casella in qualsiasi direzione' : '1 square in any direction'}</p>
                        <p style={{marginBottom: '8px'}}><strong>L2 (Presenza Regale):</strong> {language === 'it' ? 'Una SOLA volta per partita può muoversi di 2 caselle in linea retta (ortogonale o diagonale). Se usa questa abilità, non può attivare War Cry nella stessa partita!' : 'Only ONCE per game can move 2 squares in a straight line (orthogonal or diagonal). If using this ability, cannot activate War Cry in the same game!'}</p>
                        <p style={{fontSize: '0.85em', color: '#aaa', fontStyle: 'italic'}}>
                          {language === 'it' ? 'Esempio: Re in e1 può muoversi in e3 (2 avanti), c3 (2 diagonale), c1 (2 laterale), ecc. Una sola volta per tutta la partita!' : 'Example: King on e1 can move to e3 (2 forward), c3 (2 diagonal), c1 (2 sideways), etc. Only once per entire game!'}
                        </p>
                      </div>
                    </div>
                    
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Victory Overlay - Professional Style */}
      {game.gameState !== 'playing' && !victoryOverlayClosed && (
        <div className="modal-overlay victory-overlay">
          <div className="modal-card victory-card">
            <button 
              onClick={() => setVictoryOverlayClosed(true)} 
              className="btn-close-simple"
              title={language === 'it' ? 'Chiudi' : 'Close'}
            >
              CLOSE
            </button>
            
            <div className="victory-content">
              <div className="victory-emoji">
                {game.gameState === 'white-wins' ? '👑' : game.gameState === 'black-wins' ? '👑' : '🤝'}
              </div>
              
              <h2 className="victory-title">
                {game.gameState === 'white-wins' 
                  ? (game.mode === 'pve' && game.playerRole === 'white' ? t.youWon : t.whiteWins)
                  : game.gameState === 'black-wins'
                  ? (game.mode === 'pve' && game.playerRole === 'black' ? t.youWon : t.blackWins)
                  : t.draw
                }
              </h2>
              
              <p className="victory-subtitle">
                {game.gameState === 'white-wins' || game.gameState === 'black-wins'
                  ? (game.throneConsecutiveTurns[game.gameState === 'white-wins' ? 'white' : 'black'] >= 2
                     ? t.throneConquest 
                     : t.regicide)
                  : (language === 'it' ? 'Partita terminata in parità' : 'Game ended in draw')}
              </p>
              
              <div className="victory-actions">
                <button onClick={restartGame} className="btn-primary btn-large">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
                  </svg>
                  <span>{t.playAgain}</span>
                </button>
                
                <div className="victory-secondary-actions">
                  <button onClick={startReplay} className="btn-text">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polygon points="5 3 19 12 5 21 5 3"/>
                    </svg>
                    <span>{language === 'it' ? 'Guarda Replay' : 'Watch Replay'}</span>
                  </button>
                  
                  <button onClick={resetGame} className="btn-text">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 12h18M3 6h18M3 18h18"/>
                    </svg>
                    <span>{t.mainMenu}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Options Modal */}
      {showOptions && (
        <div className="modal-overlay" onClick={() => setShowOptions(false)}>
          <div className="modal-card options-modal-content" onClick={(e) => e.stopPropagation()}>
            <button 
              onClick={() => setShowOptions(false)} 
              className="btn-close-simple"
              title={language === 'it' ? 'Chiudi' : 'Close'}
            >
              CLOSE
            </button>
            <div className="info-section-header">
              <h2>{language === 'it' ? 'Opzioni' : 'Options'}</h2>
            </div>
            
            {/* Board Theme Selector */}
            <div className="options-section">
              <h3 className="options-section-title">
                {language === 'it' ? '🎨 Tema Scacchiera' : '🎨 Board Theme'}
              </h3>
              <div className="theme-grid">
                {BOARD_THEMES.map(theme => (
                  <button
                    key={theme.id}
                    onClick={() => setBoardTheme(theme)}
                    className={`theme-option ${boardTheme.id === theme.id ? 'active' : ''}`}
                    title={language === 'it' ? theme.nameIt : theme.name}
                  >
                    <div className="theme-preview">
                      <div 
                        className="theme-square light"
                        style={{ backgroundColor: theme.lightSquare }}
                      />
                      <div 
                        className="theme-square dark"
                        style={{ backgroundColor: theme.darkSquare }}
                      />
                    </div>
                    <span className="theme-name">
                      {language === 'it' ? theme.nameIt : theme.name}
                    </span>
                    {boardTheme.id === theme.id && (
                      <span className="theme-check">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Board;
