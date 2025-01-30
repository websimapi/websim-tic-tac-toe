document.addEventListener('DOMContentLoaded', () => {
  const turnIndicator = document.querySelector('.turn-indicator');
  const gameBoard = document.querySelector('.game-board');
  let currentPlayer = 'X';
  let boardState = Array(9).fill('');
  let gameEnded = false;

  const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
    [0, 4, 8], [2, 4, 6] // diagonals
  ];

  function updateTurnIndicator(message = `${currentPlayer}'s Turn`) {
    turnIndicator.textContent = message;
    turnIndicator.dataset.player = currentPlayer;
  }

  function checkWin() {
    return winPatterns.some(pattern => {
      const [a, b, c] = pattern;
      return boardState[a] && 
             boardState[a] === boardState[b] && 
             boardState[a] === boardState[c];
    });
  }

  function checkDraw() {
    return boardState.every(cell => cell !== '');
  }

  function showResult(winner) {
    if (winner) {
      const loser = winner === 'X' ? 'O' : 'X';
      turnIndicator.textContent = `${winner} Wins! 🎉 ${loser} 🤞`;
    } else {
      turnIndicator.textContent = "It's a Draw! 🤝";
    }
    gameBoard.classList.add('game-ended');
  }

  function handleMove(index, cell) {
    if (boardState[index] || gameEnded) return;
    
    boardState[index] = currentPlayer;
    cell.textContent = currentPlayer;
    cell.style.color = currentPlayer === 'X' ? 'black' : 'red';

    if (checkWin()) {
      gameEnded = true;
      showResult(currentPlayer);
      return;
    }

    if (checkDraw()) {
      gameEnded = true;
      showResult(null);
      return;
    }

    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    updateTurnIndicator();
  }

  // Initialize the game
  updateTurnIndicator();

  // Set up event listeners
  document.querySelectorAll('.cell').forEach(cell => {
    cell.addEventListener('click', () => {
      const index = parseInt(cell.dataset.index);
      handleMove(index, cell);
    });
  });
});