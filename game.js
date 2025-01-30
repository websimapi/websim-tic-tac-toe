document.addEventListener('DOMContentLoaded', () => {
  const turnIndicator = document.querySelector('.turn-indicator');
  let currentPlayer = 'X';

  function updateTurnIndicator() {
    turnIndicator.textContent = `${currentPlayer}'s Turn`;
    turnIndicator.dataset.player = currentPlayer;
  }

  updateTurnIndicator();

  // This is a placeholder for the full game logic that will come later
  document.querySelectorAll('.cell').forEach(cell => {
    cell.addEventListener('click', () => {
      if (!cell.textContent) {
        cell.textContent = currentPlayer;
        cell.style.color = currentPlayer === 'X' ? 'black' : 'red';
        currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
        updateTurnIndicator();
      }
    });
  });
});