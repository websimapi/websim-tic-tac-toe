import { ScoreManager } from './score-manager.js';
import { UIManager } from './ui-manager.js';
import { OnlineManager } from './online-manager.js';

export class TicTacToeGame {
  constructor() {
    this.ui = new UIManager(this);
    this.scoreManager = new ScoreManager();
    this.onlineManager = null;
    
    this.boardState = Array(9).fill('');
    this.gameEnded = false;
    this.isOnlineGame = false;
    this.currentTurn = null;

    this.setupEventListeners();
  }

  setupEventListeners() {
    document.getElementById('local-game').addEventListener('click', () => this.startLocalGame());
    document.getElementById('online-game').addEventListener('click', () => this.startOnlineGame());
    
    this.ui.gameBoard.querySelectorAll('.cell').forEach(cell => {
      cell.addEventListener('click', () => {
        const index = parseInt(cell.dataset.index);
        this.handleMove(index);
      });
    });
  }

  startLocalGame() {
    this.isOnlineGame = false;
    this.ui.showGame();
    this.resetGame();
    this.currentTurn = 'X';
    this.ui.updateTurnIndicator(this.currentTurn);
  }

  async startOnlineGame() {
    this.isOnlineGame = true;
    this.ui.showWaitingScreen();
    
    this.onlineManager = new OnlineManager(this);
    await this.onlineManager.initialize();
  }

  isMyTurn() {
    if (!this.isOnlineGame) return true;
    return this.currentTurn === this.onlineManager.room.party.client.id;
  }

  handleMove(index) {
    if (this.boardState[index] || this.gameEnded || !this.isMyTurn()) return;
    
    if (this.isOnlineGame) {
      this.makeMove(index, this.onlineManager.room.party.client.id);
      this.onlineManager.sendMove(index);
    } else {
      this.makeMove(index, this.currentTurn);
    }
  }

  makeMove(index, player) {
    if (this.boardState[index] || this.gameEnded) return;

    this.boardState[index] = player;
    this.ui.updateCell(index, player, this.isOnlineGame ? this.onlineManager.room.party.peers[player].username : null);

    if (this.checkWin()) {
      this.gameEnded = true;
      this.showResult(player);
      return;
    }

    if (this.checkDraw()) {
      this.gameEnded = true;
      this.showResult(null);
      return;
    }

    this.switchTurns(player);
  }

  switchTurns(lastPlayer) {
    if (this.isOnlineGame) {
      const peerIds = Object.keys(this.onlineManager.room.party.peers).sort();
      this.currentTurn = peerIds[0] === lastPlayer ? peerIds[1] : peerIds[0];
    } else {
      this.currentTurn = this.currentTurn === 'X' ? 'O' : 'X';
    }
    
    this.ui.updateTurnIndicator(this.currentTurn);
  }

  checkWin() {
    const winPatterns = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6]
    ];

    return winPatterns.some(pattern => {
      const [a, b, c] = pattern;
      return this.boardState[a] && 
             this.boardState[a] === this.boardState[b] && 
             this.boardState[a] === this.boardState[c];
    });
  }

  checkDraw() {
    return this.boardState.every(cell => cell !== '');
  }

  async showResult(winner) {
    if (this.isOnlineGame) {
      await this.onlineManager.handleGameEnd(winner);
    } else {
      this.ui.showLocalGameResult(winner);
    }
  }

  resetGame() {
    this.boardState = Array(9).fill('');
    this.gameEnded = false;
    this.ui.resetBoard();
  }

  returnToMenu() {
    this.ui.showMenu();
    this.resetGame();
    
    if (this.isOnlineGame) {
      this.onlineManager.cleanup();
      this.onlineManager = null;
      this.isOnlineGame = false;
    }
  }
}