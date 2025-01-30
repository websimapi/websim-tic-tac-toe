import { UIManager } from './ui-manager.js';
import { OnlineManager } from './online-manager.js';
import { ScoreManager } from './score-manager.js';

export class TicTacToeGame {
  constructor() {
    this.ui = new UIManager(this);
    this.scoreManager = new ScoreManager();
    this.onlineManager = new OnlineManager(this);
    
    this.boardState = Array(9).fill('');
    this.gameEnded = false;
    this.currentTurn = null;

    this.setupEventListeners();
    this.initialize();
  }

  async initialize() {
    await this.scoreManager.showMainMenuScore();
    await this.onlineManager.initialize();
  }

  setupEventListeners() {
    this.ui.gameBoard.querySelectorAll('.cell').forEach(cell => {
      cell.addEventListener('click', () => {
        const index = parseInt(cell.dataset.index);
        this.handleMove(index);
      });
    });
  }

  isMyTurn() {
    return this.currentTurn === this.onlineManager.room.party.client.id;
  }

  handleMove(index) {
    if (this.boardState[index] || this.gameEnded || !this.isMyTurn()) return;
    
    this.makeMove(index, this.onlineManager.room.party.client.id);
    this.onlineManager.sendMove(index);
  }

  makeMove(index, player) {
    if (this.boardState[index] || this.gameEnded) return;

    this.boardState[index] = player;
    this.ui.updateCell(index, player, this.onlineManager.room.party.peers[player].username);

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
    const peerIds = Object.keys(this.onlineManager.room.party.peers).sort();
    this.currentTurn = peerIds[0] === lastPlayer ? peerIds[1] : peerIds[0];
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
    await this.onlineManager.handleGameEnd(winner);
  }

  resetGame() {
    this.boardState = Array(9).fill('');
    this.gameEnded = false;
    this.ui.resetBoard();
  }

  returnToMenu() {
    this.ui.showMenu();
    this.resetGame();
    this.onlineManager.initialize();
  }
}