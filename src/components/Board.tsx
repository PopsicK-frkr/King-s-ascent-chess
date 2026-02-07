import { useState, useCallback, useEffect, useRef } from 'react';
import type { Position, GameMode, Piece, Difficulty, Language } from '../constants';
import Square from './Square';
import CoinFlip from './CoinFlip';
import { initializeGame, getValidMoves, makeMove, isSamePosition, isThroneSquare, useWarCry, flipPosition, unflipPosition } from '../gameLogic';
import { getAIMoveWithOllama } from '../aiService';
import { UI_TEXT, getDifficultyLabel, DIFFICULTIES, LANGUAGES } from '../i18n';
import './Board.css';

type Screen = 'menu' | 'pve-difficulty' | 'eve-difficulty' | 'coinflip' | 'game';
type Tab = 'modes' | 'info' | 'rules' | 'legend';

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
      aiTimeoutRef.current = setTimeout(() => {
        getAIMoveWithOllama(game, currentDifficulty, language, game.isBoardFlipped).then((result) => {
          if (result) {
            if (game.currentPlayer === 'white') {
              setWhiteCommentary(result.commentary);
            } else {
              setBlackCommentary(result.commentary);
            }
            
            if (result.useWarCry) {
              const newGame = useWarCry(game);
              setGame(newGame);
            }
            
            setGame(prevGame => {
              const updatedGame = makeMove(prevGame, result.from, result.to);
              if (game.currentPlayer === 'white') {
                return { ...updatedGame, whiteCommentary: result.commentary };
              } else {
                return { ...updatedGame, blackCommentary: result.commentary };
              }
            });
          }
          setGame(prev => ({ ...prev, isThinking: false }));
        }).catch((error) => {
          console.error('AI move error:', error);
          setGame(prev => ({ ...prev, isThinking: false }));
        });
      }, 800 + Math.random() * 1200); // Random delay 800-2000ms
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
      const isValidMove = game.validMoves.some(move => isSamePosition(move, actualPosition));
      
      if (isValidMove) {
        const newGame = makeMove(game, game.selectedPiece.position, actualPosition);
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
    if (game.mode === 'eve') return;
    if (game.mode === 'pve' && game.currentPlayer !== game.playerRole) return;
    
    const newGame = useWarCry(game);
    if (newGame !== game) {
      setGame(newGame);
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

  const isValidMove = (row: number, col: number): boolean => {
    const actualPosition = game.isBoardFlipped 
      ? unflipPosition({ row, col }, true)
      : { row, col };
    return game.validMoves.some(move => move.row === actualPosition.row && move.col === actualPosition.col);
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
    if (!game.warCryActive[piece.color]) return false;
    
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
    
    if (game.throneControl.white || game.throneTurns.white > 0) {
      const progress = game.throneTurns.white;
      indicators.push(
        <div key="white" className={`throne-indicator ${progress > 0 ? 'active' : ''}`}>
          <span className="throne-crown-small">👑</span>
          <span className="throne-color">White</span>
          <span className="throne-progress">{progress}/3</span>
          {progress === 2 && <span className="throne-warning">⚠️</span>}
          {progress >= 3 && <span className="throne-victory">🎉</span>}
        </div>
      );
    }
    
    if (game.throneControl.black || game.throneTurns.black > 0) {
      const progress = game.throneTurns.black;
      indicators.push(
        <div key="black" className={`throne-indicator ${progress > 0 ? 'active' : ''}`}>
          <span className="throne-crown-small">👑</span>
          <span className="throne-color">Black</span>
          <span className="throne-progress">{progress}/3</span>
          {progress === 2 && <span className="throne-warning">⚠️</span>}
          {progress >= 3 && <span className="throne-victory">🎉</span>}
        </div>
      );
    }
    
    return indicators.length > 0 ? (
      <div className="throne-indicators-container">
        {indicators}
      </div>
    ) : null;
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
        <div className="menu-header">
          <h1 className="game-title">👑 {t.title}</h1>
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
        
        <div className="menu-tabs">
          <button 
            onClick={() => setActiveTab('modes')} 
            className={`menu-tab ${activeTab === 'modes' ? 'active' : ''}`}
          >
            {t.selectMode}
          </button>
          <button 
            onClick={() => setActiveTab('info')} 
            className={`menu-tab ${activeTab === 'info' ? 'active' : ''}`}
          >
            {language === 'it' ? 'Regole & Legenda' : 'Rules & Legend'}
          </button>
        </div>

        <div className="tab-content">
          {activeTab === 'modes' && (
            <div className="mode-selection">
              <div className="mode-buttons">
                <button onClick={() => startGame('pvp')} className="mode-btn">
                  <span className="btn-icon">👥</span>
                  <span className="btn-text">{t.pvp}</span>
                </button>
                <button onClick={() => startGame('pve')} className="mode-btn">
                  <span className="btn-icon">🤖</span>
                  <span className="btn-text">{t.pve}</span>
                </button>
                <button onClick={() => startGame('eve')} className="mode-btn">
                  <span className="btn-icon">⚔️</span>
                  <span className="btn-text">{t.eve}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="info-section">
              <div className="info-tabs">
                <button 
                  onClick={() => setInfoSubTab('rules')} 
                  className={`info-tab ${infoSubTab === 'rules' ? 'active' : ''}`}
                >
                  {language === 'it' ? 'Regole' : 'Rules'}
                </button>
                <button 
                  onClick={() => setInfoSubTab('legend')} 
                  className={`info-tab ${infoSubTab === 'legend' ? 'active' : ''}`}
                >
                  {language === 'it' ? 'Legenda' : 'Legend'}
                </button>
              </div>
              
              <div className="info-content">
                {infoSubTab === 'rules' && (
                  <>
                    <div className="info-block">
                      <h3>🏆 {language === 'it' ? 'Obiettivi' : 'Objectives'}</h3>
                      <div className="info-cards">
                        <div className="info-card">
                          <span className="card-icon">👑</span>
                          <h4>{language === 'it' ? 'Conquista del Trono' : 'Throne Conquest'}</h4>
                          <p>{t.throneDesc}</p>
                        </div>
                        <div className="info-card">
                          <span className="card-icon">⚔️</span>
                          <h4>{language === 'it' ? 'Regicidio' : 'Regicide'}</h4>
                          <p>{language === 'it' ? 'Cattura il Re avversario (non c\'è scacco).' : 'Capture the enemy King (no check).'}</p>
                        </div>
                      </div>
                    </div>

                    <div className="info-block">
                      <h3>⚡ {language === 'it' ? 'Poteri Speciali' : 'Special Powers'}</h3>
                      <div className="info-cards">
                        <div className="info-card">
                          <span className="card-icon">📢</span>
                          <h4>{language === 'it' ? 'Grido di Guerra' : 'War Cry'}</h4>
                          <p>{t.warCryDesc}</p>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {infoSubTab === 'legend' && (
                  <div className="info-block">
                    <h3>♟️ {t.pieceLegend}</h3>
                    <div className="piece-grid">
                      <div className="piece-card">
                        <span className="piece-icon">♟️</span>
                        <h4>{language === 'it' ? 'Pedone' : 'Pawn'}</h4>
                        <ul>
                          <li><strong>L1:</strong> {language === 'it' ? 'Standard' : 'Standard'}</li>
                          <li><strong>L2:</strong> {language === 'it' ? 'Muove come Re' : 'Moves like King'}</li>
                          <li><strong>L3:</strong> {language === 'it' ? 'Contrattacca' : 'Counter-attacks'}</li>
                        </ul>
                      </div>
                      <div className="piece-card">
                        <span className="piece-icon">♜</span>
                        <h4>{language === 'it' ? 'Torre' : 'Rook'}</h4>
                        <ul>
                          <li><strong>L1:</strong> {language === 'it' ? 'Ortogonale' : 'Orthogonal'}</li>
                          <li><strong>L2:</strong> {language === 'it' ? '+1 diagonale' : '+1 diagonal'}</li>
                          <li><strong>L3:</strong> {language === 'it' ? 'Immune L1' : 'Immune to L1'}</li>
                        </ul>
                      </div>
                      <div className="piece-card">
                        <span className="piece-icon">♞</span>
                        <h4>{language === 'it' ? 'Cavallo' : 'Knight'}</h4>
                        <ul>
                          <li><strong>L1:</strong> {language === 'it' ? 'Salto a L' : 'L-jump'}</li>
                          <li><strong>L2:</strong> {language === 'it' ? '+1 scivolata' : '+1 slide'}</li>
                          <li><strong>L3:</strong> {language === 'it' ? 'Due salti' : 'Two jumps'}</li>
                        </ul>
                      </div>
                      <div className="piece-card">
                        <span className="piece-icon">♝</span>
                        <h4>{language === 'it' ? 'Alfiere' : 'Bishop'}</h4>
                        <ul>
                          <li><strong>L1:</strong> {language === 'it' ? 'Diagonale' : 'Diagonal'}</li>
                          <li><strong>L2:</strong> {language === 'it' ? '+1 ortogonale' : '+1 orthogonal'}</li>
                          <li><strong>L3:</strong> {language === 'it' ? 'Salta alleato' : 'Jumps ally'}</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Render PvE difficulty selection screen
  if (screen === 'pve-difficulty') {
    return (
      <div className="game-container difficulty-screen">
        <div className="difficulty-header">
          <h1 className="game-title">👑 {t.title}</h1>
        </div>
        
        <div className="difficulty-content">
          <div className="difficulty-section centered">
            <h2 className="difficulty-title">🤖 {language === 'it' ? 'Seleziona il tuo avversario' : 'Select Your Opponent'}</h2>
            
            <div className="difficulty-grid">
              {DIFFICULTIES.map(diff => (
                <button
                  key={diff}
                  onClick={() => setDifficulty(diff)}
                  className={`difficulty-card ${difficulty === diff ? 'active' : ''}`}
                >
                  <span className="card-avatar">{getAIAvatar(diff)}</span>
                  <span className="card-name">{getDifficultyLabel(diff, language)}</span>
                </button>
              ))}
            </div>
          </div>
          
          <div className="selected-preview">
            <div className="selected-ai-display">
              <span className="selected-avatar">{getAIAvatar(difficulty)}</span>
              <span className="selected-name">{getDifficultyLabel(difficulty, language)}</span>
            </div>
          </div>
          
          <div className="action-buttons">
            <button onClick={() => setScreen('menu')} className="back-btn">
              ← {language === 'it' ? 'Indietro' : 'Back'}
            </button>
            <button onClick={startPvE} className="start-btn">
              {language === 'it' ? 'Lancia la Moneta →' : 'Flip Coin →'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render EvE difficulty selection screen
  if (screen === 'eve-difficulty') {
    return (
      <div className="game-container difficulty-screen">
        <div className="difficulty-header">
          <h1 className="game-title">👑 {t.title}</h1>
        </div>
        
        <div className="difficulty-content">
          <div className="difficulty-sections">
            {/* White AI Selection */}
            <div className="difficulty-section">
              <h3 className="section-title">⚪ {language === 'it' ? 'AI Bianca' : 'White AI'}</h3>
              <div className="difficulty-grid small">
                {DIFFICULTIES.map(diff => (
                  <button
                    key={`white-${diff}`}
                    onClick={() => setDifficultyWhite(diff)}
                    className={`difficulty-card small ${difficultyWhite === diff ? 'active' : ''}`}
                  >
                    <span className="card-avatar">{getAIAvatar(diff)}</span>
                    <span className="card-name">{getDifficultyLabel(diff, language)}</span>
                  </button>
                ))}
              </div>
            </div>
            
            {/* VS Divider */}
            <div className="vs-divider">
              <span className="vs-text">VS</span>
            </div>
            
            {/* Black AI Selection */}
            <div className="difficulty-section">
              <h3 className="section-title">⚫ {language === 'it' ? 'AI Nera' : 'Black AI'}</h3>
              <div className="difficulty-grid small">
                {DIFFICULTIES.map(diff => (
                  <button
                    key={`black-${diff}`}
                    onClick={() => setDifficultyBlack(diff)}
                    className={`difficulty-card small ${difficultyBlack === diff ? 'active' : ''}`}
                  >
                    <span className="card-avatar">{getAIAvatar(diff)}</span>
                    <span className="card-name">{getDifficultyLabel(diff, language)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          {/* Matchup Preview */}
          <div className="matchup-preview">
            <div className="matchup-display">
              <div className="matchup-ai">
                <span className="matchup-avatar">{getAIAvatar(difficultyWhite)}</span>
                <span className="matchup-name">{getDifficultyLabel(difficultyWhite, language)}</span>
                <span className="matchup-color">⚪</span>
              </div>
              <span className="matchup-vs">VS</span>
              <div className="matchup-ai">
                <span className="matchup-avatar">{getAIAvatar(difficultyBlack)}</span>
                <span className="matchup-name">{getDifficultyLabel(difficultyBlack, language)}</span>
                <span className="matchup-color">⚫</span>
              </div>
            </div>
          </div>
          
          <div className="action-buttons">
            <button onClick={() => setScreen('menu')} className="back-btn">
              ← {language === 'it' ? 'Indietro' : 'Back'}
            </button>
            <button onClick={startEvE} className="start-btn">
              {language === 'it' ? 'Inizia Partita →' : 'Start Game →'}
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
    if (replayMoveIndex < game.moveHistory.length) {
      setReplayMoveIndex(prev => prev + 1);
    }
    if (isReplaying) {
      setIsReplaying(false);
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
    }
  };

  const handleReplayPlay = () => {
    if (isReplaying) {
      // Pause
      setIsReplaying(false);
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
    } else {
      // Play
      setIsReplaying(true);
      
      const playNext = (index: number) => {
        if (index <= game.moveHistory.length) {
          setReplayMoveIndex(index);
          if (index < game.moveHistory.length) {
            replayTimeoutRef.current = setTimeout(() => playNext(index + 1), 2000);
          } else {
            setIsReplaying(false);
          }
        }
      };
      
      if (replayMoveIndex >= game.moveHistory.length) {
        setReplayMoveIndex(0);
        replayTimeoutRef.current = setTimeout(() => playNext(1), 2000);
      } else {
        replayTimeoutRef.current = setTimeout(() => playNext(replayMoveIndex + 1), 2000);
      }
    }
  };

  /*
  const startReplayOld = () => {
    setVictoryOverlayClosed(true);
    setIsReplayMode(true);
    setReplayIndex(0);
    setIsPlayingReplay(false);
  };

  const stopReplay = () => {
    setIsReplayMode(false);
    setReplayIndex(0);
    setIsPlayingReplay(false);
    if (replayTimeoutRef.current) {
      clearTimeout(replayTimeoutRef.current);
    }
  };

  const handleReplayBack = () => {
    if (replayIndex > 0) {
      setReplayIndex(prev => prev - 1);
    }
    if (isPlayingReplay) {
      setIsPlayingReplay(false);
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
    }
  };

  const handleReplayForward = () => {
    if (replayIndex < game.moveHistory.length) {
      setReplayIndex(prev => prev + 1);
    }
    if (isPlayingReplay) {
      setIsPlayingReplay(false);
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
    }
  };

  const handleReplayPlay = () => {
    if (isPlayingReplay) {
      setIsPlayingReplay(false);
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
    } else {
      setIsPlayingReplay(true);
      const playNext = (index: number) => {
        if (index <= game.moveHistory.length) {
          setReplayIndex(index);
          if (index < game.moveHistory.length) {
            replayTimeoutRef.current = setTimeout(() => playNext(index + 1), 2000);
          } else {
            setIsPlayingReplay(false);
          }
        }
      };
      
      if (replayIndex >= game.moveHistory.length) {
        setReplayIndex(0);
        replayTimeoutRef.current = setTimeout(() => playNext(1), 2000);
      } else {
        replayTimeoutRef.current = setTimeout(() => playNext(replayIndex + 1), 2000);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (replayTimeoutRef.current) {
        clearTimeout(replayTimeoutRef.current);
      }
    };
  }, []);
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
      {/* Top Navigation Bar */}
      <div className="game-top-bar">
        <button onClick={resetGame} className="top-bar-btn">
          📋 {t.mainMenu}
        </button>
        <h1 className="game-title">👑 {t.title}</h1>
        <button onClick={() => { setActiveTab('rules'); setShowGameInfo(true); }} className="top-bar-btn">
          ℹ️ {language === 'it' ? 'Info' : 'Info'}
        </button>
      </div>

      {/* Turn Indicator - Above Board */}
      <div className="turn-indicator-container">
        <div className="turn-indicator">
          {getTurnIndicator()}
        </div>
        {getThroneIndicator()}
        {/* Replay Controls - Only in replay mode, positioned absolutely */}
        {isReplayMode && (
          <div className="replay-controls-floating">
            <button 
              onClick={handleReplayBack}
              className="replay-btn-small"
              disabled={replayMoveIndex <= 0}
              title={language === 'it' ? 'Indietro' : 'Back'}
            >
              <span className="replay-icon">⏮️</span>
            </button>
            <button 
              onClick={handleReplayPlay}
              className={`replay-btn-small ${isReplaying ? 'active' : ''}`}
              title={isReplaying ? (language === 'it' ? 'Pausa' : 'Pause') : (language === 'it' ? 'Play' : 'Play')}
            >
              <span className="replay-icon">{isReplaying ? '⏸️' : '▶️'}</span>
            </button>
            <button 
              onClick={handleReplayForward}
              className="replay-btn-small"
              disabled={replayMoveIndex >= game.moveHistory.length}
              title={language === 'it' ? 'Avanti' : 'Forward'}
            >
              <span className="replay-icon">⏭️</span>
            </button>
            <span className="replay-text">
              {replayMoveIndex} / {game.moveHistory.length}
            </span>
          </div>
        )}
      </div>

      {/* Main Game Area */}
      <div className="game-main-area">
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
            <div className="board-container">
              <div className="board">
                {(displayGame.isBoardFlipped 
                  ? [...displayGame.board].reverse()
                  : displayGame.board
                ).map((row, rowIndex) => (
                  <div key={rowIndex} className="board-row">
                    {row.map((square, colIndex) => {
                      const actualRow = displayGame.isBoardFlipped ? 7 - rowIndex : rowIndex;
                      return (
                        <Square
                          key={`${rowIndex}-${colIndex}`}
                          position={square.position}
                          piece={square.piece}
                          isLight={(actualRow + colIndex) % 2 === 0}
                          isValidMove={isReplayMode ? false : isValidMove(rowIndex, colIndex)}
                          isSelected={isReplayMode ? false : isSelected(rowIndex, colIndex)}
                          isThrone={isThroneSquare(square.position)}
                          throneClass={isReplayMode ? '' : getThroneClass(rowIndex, colIndex)}
                          lastMovePosition={isReplayMode ? null : isLastMove(rowIndex, colIndex)}
                          isWarCryActive={isReplayMode ? false : isPieceUnderWarCry(square.piece)}
                          onClick={isReplayMode ? () => {} : () => handleSquareClick(rowIndex, colIndex)}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
              <div className="throne-crown">👑</div>
            </div>
          </div>
        </div>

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
      </div>
      
      {/* Game Info Modal */}
      {showGameInfo && (
        <div className="modal-overlay" onClick={() => setShowGameInfo(false)}>
          <div className="modal-content info-modal-content" onClick={(e) => e.stopPropagation()}>
            <button 
              onClick={() => setShowGameInfo(false)} 
              className="victory-close-btn info-close-btn"
              title={language === 'it' ? 'Chiudi' : 'Close'}
            >
              ✕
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
                    <h3>🏆 {language === 'it' ? 'Obiettivi' : 'Objectives'}</h3>
                    <div className="info-cards">
                      <div className="info-card">
                        <span className="card-icon">👑</span>
                        <h4>{language === 'it' ? 'Conquista del Trono' : 'Throne Conquest'}</h4>
                        <p>{t.throneDesc}</p>
                      </div>
                      <div className="info-card">
                        <span className="card-icon">⚔️</span>
                        <h4>{language === 'it' ? 'Regicidio' : 'Regicide'}</h4>
                        <p>{language === 'it' ? 'Cattura il Re avversario (non c\'è scacco).' : 'Capture the enemy King (no check).'}</p>
                      </div>
                    </div>
                  </div>

                  <div className="info-block">
                    <h3>⚡ {language === 'it' ? 'Poteri Speciali' : 'Special Powers'}</h3>
                    <div className="info-cards">
                      <div className="info-card">
                        <span className="card-icon">📢</span>
                        <h4>{language === 'it' ? 'Grido di Guerra' : 'War Cry'}</h4>
                        <p>{t.warCryDesc}</p>
                      </div>
                    </div>
                  </div>
                </>
              )}
              {activeTab === 'legend' && (
                <div className="info-block">
                  <h3>♟️ {t.pieceLegend}</h3>
                  <div className="piece-grid">
                    <div className="piece-card">
                      <span className="piece-icon">♟️</span>
                      <h4>{language === 'it' ? 'Pedone' : 'Pawn'}</h4>
                      <ul>
                        <li><strong>L1:</strong> {language === 'it' ? 'Standard' : 'Standard'}</li>
                        <li><strong>L2:</strong> {language === 'it' ? 'Muove come Re' : 'Moves like King'}</li>
                        <li><strong>L3:</strong> {language === 'it' ? 'Contrattacca' : 'Counter-attacks'}</li>
                      </ul>
                    </div>
                    <div className="piece-card">
                      <span className="piece-icon">♜</span>
                      <h4>{language === 'it' ? 'Torre' : 'Rook'}</h4>
                      <ul>
                        <li><strong>L1:</strong> {language === 'it' ? 'Ortogonale' : 'Orthogonal'}</li>
                        <li><strong>L2:</strong> {language === 'it' ? '+1 diagonale' : '+1 diagonal'}</li>
                        <li><strong>L3:</strong> {language === 'it' ? 'Immune L1' : 'Immune to L1'}</li>
                      </ul>
                    </div>
                    <div className="piece-card">
                      <span className="piece-icon">♞</span>
                      <h4>{language === 'it' ? 'Cavallo' : 'Knight'}</h4>
                      <ul>
                        <li><strong>L1:</strong> {language === 'it' ? 'Salto a L' : 'L-jump'}</li>
                        <li><strong>L2:</strong> {language === 'it' ? '+1 scivolata' : '+1 slide'}</li>
                        <li><strong>L3:</strong> {language === 'it' ? 'Due salti' : 'Two jumps'}</li>
                      </ul>
                    </div>
                    <div className="piece-card">
                      <span className="piece-icon">♝</span>
                      <h4>{language === 'it' ? 'Alfiere' : 'Bishop'}</h4>
                      <ul>
                        <li><strong>L1:</strong> {language === 'it' ? 'Diagonale' : 'Diagonal'}</li>
                        <li><strong>L2:</strong> {language === 'it' ? '+1 ortogonale' : '+1 orthogonal'}</li>
                        <li><strong>L3:</strong> {language === 'it' ? 'Salta alleato' : 'Jumps ally'}</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Victory Overlay */}
      {game.gameState !== 'playing' && !victoryOverlayClosed && (
        <div className="victory-overlay">
          <div className="victory-modal">
            <button 
              onClick={() => setVictoryOverlayClosed(true)} 
              className="victory-close-btn"
              title={language === 'it' ? 'Chiudi' : 'Close'}
            >
              ✕
            </button>
            <div className="victory-content">
              <div className="victory-icon">
                {game.gameState === 'white-wins' ? '👑' : game.gameState === 'black-wins' ? '👑' : '🤝'}
              </div>
              <h1 className="victory-title">
                {game.gameState === 'white-wins' 
                  ? (game.mode === 'pve' && game.playerRole === 'white' ? t.youWon : t.whiteWins)
                  : game.gameState === 'black-wins'
                  ? (game.mode === 'pve' && game.playerRole === 'black' ? t.youWon : t.blackWins)
                  : t.draw
                }
              </h1>
              <p className="victory-reason">
                {game.gameState === 'white-wins' || game.gameState === 'black-wins'
                  ? (game.throneControl[game.gameState === 'white-wins' ? 'white' : 'black'] 
                     ? t.throneConquest 
                     : t.regicide)
                  : (language === 'it' ? 'Partita terminata in parità' : 'Game ended in draw')}
              </p>
              <div className="victory-buttons">
                <button onClick={startReplay} className="victory-btn-replay">
                  <span className="btn-icon">▶️</span>
                  <span className="btn-text">{language === 'it' ? 'Replay' : 'Replay'}</span>
                </button>
                <button onClick={restartGame} className="victory-btn-primary">
                  <span className="btn-icon">🔄</span>
                  <span className="btn-text">{t.playAgain}</span>
                </button>
                <button onClick={resetGame} className="victory-btn-secondary">
                  <span className="btn-icon">📋</span>
                  <span className="btn-text">{t.mainMenu}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Board;
