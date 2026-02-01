import { useState, useCallback, useEffect, useRef } from 'react';
import type { Position, GameMode, Piece } from '../constants';
import Square from './Square';
import CoinFlip from './CoinFlip';
import { initializeGame, getValidMoves, makeMove, isSamePosition, isThroneSquare, useWarCry, flipPosition, unflipPosition } from '../gameLogic';
import { shouldUseWarCry, getAIMove } from '../aiEngine';
import './Board.css';

type Screen = 'menu' | 'coinflip' | 'game';

function Board() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [lastGameMode, setLastGameMode] = useState<GameMode>('pvp');
  const [, setGameMode] = useState<GameMode>('pvp');
  const [game, setGame] = useState(() => initializeGame());
  const aiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (aiTimeoutRef.current) {
        clearTimeout(aiTimeoutRef.current);
      }
    };
  }, []);

  // Handle AI turns
  useEffect(() => {
    if (game.gameState !== 'playing') return;
    
    const isAITurn = 
      (game.mode === 'pve' && game.playerRole !== 'spectator' && game.currentPlayer !== game.playerRole) ||
      (game.mode === 'eve');
    
    if (isAITurn && !game.isThinking) {
      setGame(prev => ({ ...prev, isThinking: true }));
      
      // Check if AI should use war cry
      if (shouldUseWarCry(game)) {
        const newGame = useWarCry(game);
        setGame(newGame);
        return;
      }
      
      // Get AI move with 3 second delay
      getAIMove(game, game.isBoardFlipped).then((move) => {
        if (move) {
          setGame(prevGame => {
            // L'AI restituisce coordinate logiche, nessuna conversione necessaria
            return makeMove(prevGame, move.from, move.to);
          });
        }
        setGame(prev => ({ ...prev, isThinking: false }));
      });
    }
  }, [game]);

  const startGame = useCallback((mode: GameMode) => {
    setGameMode(mode);
    setLastGameMode(mode);
    if (mode === 'pve') {
      setScreen('coinflip');
    } else {
      const newGame = initializeGame();
      newGame.mode = mode;
      newGame.playerRole = mode === 'eve' ? 'spectator' : 'white';
      setGame(newGame);
      setScreen('game');
    }
  }, []);

  const restartGame = useCallback(() => {
    if (aiTimeoutRef.current) {
      clearTimeout(aiTimeoutRef.current);
    }
    
    // Riparte con l'ultima modalità giocata
    if (lastGameMode === 'pve') {
      setScreen('coinflip');
    } else {
      const newGame = initializeGame();
      newGame.mode = lastGameMode;
      newGame.playerRole = lastGameMode === 'eve' ? 'spectator' : 'white';
      setGame(newGame);
      setScreen('game');
    }
  }, [lastGameMode]);

  const handleCoinFlipComplete = useCallback((result: 'heads' | 'tails') => {
    const newGame = initializeGame();
    newGame.mode = 'pve';
    
    if (result === 'heads') {
      // Testa: giocatore è bianco, inizia per primo
      newGame.playerRole = 'white';
      newGame.isBoardFlipped = false;
    } else {
      // Croce: giocatore è nero, inizia per secondo, board specchiata
      newGame.playerRole = 'black';
      newGame.isBoardFlipped = true;
    }
    
    setGame(newGame);
    setScreen('game');
  }, []);

  const handleSquareClick = useCallback((row: number, col: number) => {
    if (game.gameState !== 'playing') return;
    
    // Check if it's player's turn in PvE mode
    if (game.mode === 'pve' && game.currentPlayer !== game.playerRole) return;
    if (game.mode === 'eve') return; // Spectator mode
    
    // Convert click position based on board flip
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
    if (game.mode === 'eve') return; // AI handles this automatically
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
    
    // Converti coordinate se la board è specchiata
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
    
    // Verifica se il Grido di Guerra è attivo per il colore del pezzo
    if (!game.warCryActive[piece.color]) return false;
    
    // Trova il re dello stesso colore
    const king = game.board.flat().find(s => 
      s.piece?.type === 'king' && s.piece.color === piece.color
    )?.piece;
    
    if (!king) return false;
    
    // Verifica se il pezzo è adiacente al re
    const rowDiff = Math.abs(piece.position.row - king.position.row);
    const colDiff = Math.abs(piece.position.col - king.position.col);
    
    // Adiacente = distanza 1 in entrambe le direzioni (incluso diagonale)
    return rowDiff <= 1 && colDiff <= 1 && (rowDiff > 0 || colDiff > 0);
  };

  const getGameStatus = () => {
    if (game.gameState !== 'playing') {
      switch (game.gameState) {
        case 'white-wins':
          return game.mode === 'pve' && game.playerRole === 'white' ? '🎉 Hai vinto!' : 'Bianco vince!';
        case 'black-wins':
          return game.mode === 'pve' && game.playerRole === 'black' ? '🎉 Hai vinto!' : 'Nero vince!';
        case 'draw':
          return 'Patta!';
      }
    }
    
    if (game.isThinking) {
      return '🤔 L\'AI sta pensando...';
    }
    
    if (game.mode === 'pvp') {
      return `Turno: ${game.currentPlayer === 'white' ? 'Bianco' : 'Nero'}`;
    } else if (game.mode === 'pve') {
      return game.currentPlayer === game.playerRole ? 'Il tuo turno' : 'Turno AI';
    } else {
      return `Turno ${game.currentPlayer === 'white' ? 'AI Bianco' : 'AI Nero'}`;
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
    
    // Bianco
    if (game.throneControl.white || game.throneTurns.white > 0) {
      const progress = game.throneTurns.white;
      indicators.push(
        <div key="white" className={`throne-indicator ${progress > 0 ? 'active' : ''}`}>
          <span className="throne-crown-small">👑</span>
          <span className="throne-color">Bianco</span>
          <span className="throne-progress">{progress}/3</span>
          {progress === 2 && <span className="throne-warning">⚠️</span>}
          {progress >= 3 && <span className="throne-victory">🎉</span>}
        </div>
      );
    }
    
    // Nero
    if (game.throneControl.black || game.throneTurns.black > 0) {
      const progress = game.throneTurns.black;
      indicators.push(
        <div key="black" className={`throne-indicator ${progress > 0 ? 'active' : ''}`}>
          <span className="throne-crown-small">👑</span>
          <span className="throne-color">Nero</span>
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

  // Render menu screen
  if (screen === 'menu') {
    return (
      <div className="game-container">
        <div className="menu-screen">
          <h1>👑 King&apos;s Ascent</h1>
          <h2>Seleziona Modalità</h2>
          <div className="menu-buttons">
            <button onClick={() => startGame('pvp')} className="menu-btn pvp">
              <span className="btn-icon">👥</span>
              <span className="btn-text">Giocatore vs Giocatore</span>
            </button>
            <button onClick={() => startGame('pve')} className="menu-btn pve">
              <span className="btn-icon">🤖</span>
              <span className="btn-text">Giocatore vs AI</span>
              <span className="btn-sub">Lancio moneta per decidere il colore</span>
            </button>
            <button onClick={() => startGame('eve')} className="menu-btn eve">
              <span className="btn-icon">⚔️</span>
              <span className="btn-text">AI vs AI</span>
              <span className="btn-sub">Guarda due AI sfidarsi</span>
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

  // Render game screen
  return (
    <div className="game-container">
      <div className="game-header">
        <h1>👑 King&apos;s Ascent</h1>
        <div className="status">{getGameStatus()}</div>
        <div className="controls">
          <button 
            onClick={handleWarCry} 
            disabled={
              game.warCryUsed[game.currentPlayer] || 
              game.gameState !== 'playing' ||
              game.isThinking ||
              (game.mode === 'pve' && game.currentPlayer !== game.playerRole) ||
              game.mode === 'eve'
            }
            className="war-cry-btn"
          >
            Grido di Guerra {!game.warCryUsed[game.currentPlayer] ? '(Disponibile)' : '(Usato)'}
          </button>
          <button onClick={resetGame} className="reset-btn">Menu Principale</button>
        </div>
        {getThroneIndicator()}
      </div>
      
      <div className="main-content">
        <div className="game-info-panel">
          <h3>Obiettivi</h3>
          <p><strong>🏆 Conquista del Trono:</strong> Il tuo Re deve occupare una delle 4 case centrali (evidenziate in oro) e sopravvivere <strong>3 turni consecutivi dell'avversario</strong> (indicatore: 0/3 → 1/3 → 2/3 → VITTORIA!). Se il Re esce, il contatore si resetta.</p>
          <p><strong>⚔️ Regicidio:</strong> Cattura il Re avversario (non c&apos;è scacco).</p>
          
          <h3>Sistema di Livelli</h3>
          <p>Ogni pezzo che effettua una cattura aumenta di livello (mostrato sul pezzo):</p>
          <ul>
            <li><strong>Livello 1:</strong> Recluta - Mosse standard</li>
            <li><strong>Livello 2:</strong> Veterano - Abilità speciali</li>
            <li><strong>Livello 3:</strong> Eroe - Potenziamento massimo</li>
          </ul>
          
          <h3>👑 Poteri del Re</h3>
          <p><strong>Passo Reale:</strong> Muove fino a 2 case in ogni direzione, può saltare i propri pezzi.</p>
          <p><strong>Grido di Guerra:</strong> Una volta per partita, i pezzi adiacenti al Re possono muoversi due volte in quel turno.</p>
          
          {game.mode === 'pve' && (
            <div className="mode-info">
              <h3>Modalità: vs AI</h3>
              <p>Giochi con i <strong>{game.playerRole === 'white' ? 'Bianchi' : 'Neri'}</strong></p>
              {game.isBoardFlipped && <p>Board specchiata per comodità</p>}
            </div>
          )}
        </div>
        
        <div className="board-wrapper">
          <div className="board-container">
            <div className="board">
              {/* Render board rows in reverse order if flipped */}
              {(game.isBoardFlipped 
                ? [...game.board].reverse()
                : game.board
              ).map((row, rowIndex) => (
                <div key={rowIndex} className="board-row">
                  {row.map((square, colIndex) => {
                    const actualRow = game.isBoardFlipped ? 7 - rowIndex : rowIndex;
                    return (
                      <Square
                        key={`${rowIndex}-${colIndex}`}
                        position={square.position}
                        piece={square.piece}
                        isLight={(actualRow + colIndex) % 2 === 0}
                        isValidMove={isValidMove(rowIndex, colIndex)}
                        isSelected={isSelected(rowIndex, colIndex)}
                        isThrone={isThroneSquare(square.position)}
                        throneClass={getThroneClass(rowIndex, colIndex)}
                        lastMovePosition={isLastMove(rowIndex, colIndex)}
                        isWarCryActive={isPieceUnderWarCry(square.piece)}
                        onClick={() => handleSquareClick(rowIndex, colIndex)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="throne-crown">👑</div>
          </div>
        </div>

        <div className="legend-panel">
          <h3>🎯 Legenda Pezzi</h3>
          <p className="legend-intro">I numeri sui pezzi indicano il livello (1-3):</p>
          
          <div className="legend-section">
            <h4>♟️ Pedone</h4>
            <ul>
              <li><strong>Livello 1:</strong> Mossa standard avanti, cattura in diagonale</li>
              <li><strong>Livello 2 (Veterano):</strong> Muove e cattura di 1 casa in qualsiasi direzione (come un Re)</li>
              <li><strong>Livello 3 (Capitano):</strong> Se un alleato entro 2 case viene catturato, effettua una mossa di risposta immediata</li>
            </ul>
          </div>
          
          <div className="legend-section">
            <h4>♜ Torre</h4>
            <ul>
              <li><strong>Livello 1:</strong> Movimento ortogonale illimitato</li>
              <li><strong>Livello 2 (Veterana):</strong> Può muoversi di 1 casa in diagonale</li>
              <li><strong>Livello 3 (Fortezza):</strong> Non può essere catturata da pezzi di Livello 1</li>
            </ul>
          </div>
          
          <div className="legend-section">
            <h4>♞ Cavallo</h4>
            <ul>
              <li><strong>Livello 1:</strong> Salto a &quot;L&quot; (2+1 casse)</li>
              <li><strong>Livello 2 (Veterano):</strong> Dopo il salto, può scivolare di 1 casa extra (solo movimento)</li>
              <li><strong>Livello 3 (Predatore):</strong> Può effettuare due salti a L nello stesso turno (cattura solo nel secondo)</li>
            </ul>
          </div>
          
          <div className="legend-section">
            <h4>♝ Alfiere</h4>
            <ul>
              <li><strong>Livello 1:</strong> Movimento diagonale illimitato</li>
              <li><strong>Livello 2 (Veterano):</strong> Può muoversi di 1 casa in croce</li>
              <li><strong>Livello 3 (Mistico):</strong> Può saltare un singolo pezzo alleato durante il movimento</li>
            </ul>
          </div>
          
          <div className="legend-section">
            <h4>♛ Regina</h4>
            <ul>
              <li><strong>Livello 1:</strong> Movimento in tutte le direzioni illimitato</li>
              <li><strong>Livello 2 (Veterana):</strong> Se termina il movimento adiacente a un alleato, può scambiarsi di posto immediatamente</li>
              <li><strong>Nota:</strong> La Regina non può salire oltre il Livello 2</li>
            </ul>
          </div>
          
          <div className="legend-section">
            <h4>♚ Re (Generale)</h4>
            <ul>
              <li><strong>Passo Reale:</strong> Muove fino a 2 case in ogni direzione, può saltare i propri pezzi</li>
              <li><strong>Grido di Guerra:</strong> Una volta per partita, potenzia i pezzi adiacenti per muoversi due volte</li>
              <li><strong>Nota:</strong> Il Re non aumenta di livello</li>
            </ul>
          </div>
        </div>
      </div>
      
      {/* Overlay Vittoria */}
      {game.gameState !== 'playing' && (
        <div className="victory-overlay">
          <div className="victory-modal">
            <div className="victory-icon">
              {game.gameState === 'white-wins' ? '👑' : game.gameState === 'black-wins' ? '👑' : '🤝'}
            </div>
            <h1 className="victory-title">
              {game.gameState === 'white-wins' 
                ? (game.mode === 'pve' && game.playerRole === 'white' ? '🎉 HAI VINTO! 🎉' : 'Vince il Bianco!')
                : game.gameState === 'black-wins'
                ? (game.mode === 'pve' && game.playerRole === 'black' ? '🎉 HAI VINTO! 🎉' : 'Vince il Nero!')
                : 'Patta!'
              }
            </h1>
            <p className="victory-reason">
              {game.gameState === 'white-wins' || game.gameState === 'black-wins'
                ? (game.throneControl[game.gameState === 'white-wins' ? 'white' : 'black'] 
                   ? 'Conquista del Trono!' 
                   : 'Regicidio!')
                : 'Partita terminata in parità'}
            </p>
            <div className="victory-buttons">
              <button onClick={restartGame} className="victory-btn play-again">
                🔄 Gioca Ancora
              </button>
              <button onClick={resetGame} className="victory-btn menu">
                📋 Menu Principale
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Board;
