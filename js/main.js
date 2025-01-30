import { TicTacToeGame } from './game.js';
import { ScoreManager } from './score-manager.js';

document.addEventListener('DOMContentLoaded', async () => {
  const scoreManager = new ScoreManager();
  await scoreManager.showMainMenuScore();
  
  const game = new TicTacToeGame();
});