export class UIManager {
  constructor(game) {
    this.game = game;
    this.mainMenu = document.getElementById('main-menu');
    this.waitingScreen = document.getElementById('waiting-screen');
    this.gameWrapper = document.getElementById('game-wrapper');
    this.turnIndicator = document.querySelector('.turn-indicator');
    this.gameBoard = document.querySelector('.game-board');
    this.returnToMenuTimeout = null;
  }

  showMenu() {
    this.gameWrapper.classList.add('hidden');
    this.waitingScreen.classList.add('hidden');
    this.mainMenu.classList.remove('hidden');
    this.removeCountdown();
  }

  showWaitingScreen() {
    this.mainMenu.classList.add('hidden');
    this.waitingScreen.classList.remove('hidden');
  }

  showGame() {
    this.waitingScreen.classList.add('hidden');
    this.gameWrapper.classList.remove('hidden');
  }

  updateCell(index, player, username) {
    const cell = this.gameBoard.children[index];
    cell.innerHTML = '';
    
    if (username) {
      const avatar = document.createElement('img');
      avatar.src = `https://images.websim.ai/avatar/${username}`;
      cell.appendChild(avatar);
    } else {
      cell.textContent = player;
      cell.style.color = player === 'X' ? 'black' : 'red';
    }
  }

  updateTurnIndicator(currentTurn) {
    if (this.game.isOnlineGame) {
      this.turnIndicator.textContent = currentTurn === this.game.onlineManager.room.party.client.id ? 
        "Your Turn" : "Opponent's Turn";
    } else {
      this.turnIndicator.textContent = `${currentTurn}'s Turn`;
    }
    this.turnIndicator.dataset.player = currentTurn;
  }

  async updateScoreDisplay(room) {
    if (!this.game.isOnlineGame) return;

    const scoreDisplay = document.querySelector('.score-display');
    scoreDisplay.classList.remove('hidden');

    const opponentId = Object.keys(room.party.peers)
      .find(id => id !== room.party.client.id);
    
    if (!opponentId) return;

    try {
      const scores = await room.collection('player_scores')
        .filter({ username: room.party.peers[opponentId].username })
        .getList();
      
      const playerScores = await room.collection('player_scores')
        .filter({ username: room.party.client.username })
        .getList();
      
      const opponentScore = scores[0]?.score || 100;
      const playerScore = playerScores[0]?.score || 100;
      
      scoreDisplay.innerHTML = `
        <div class="player-score your-score">
          <div class="username">${room.party.client.username}</div>
          <div class="score">${playerScore}</div>
          <div class="score-change"></div>
        </div>
        <div class="player-score opponent-score">
          <div class="username">${room.party.peers[opponentId].username}</div>
          <div class="score">${opponentScore}</div>
          <div class="score-change"></div>
        </div>
      `;
    } catch (error) {
      console.error('Error updating score display:', error);
    }
  }

  showLocalGameResult(winner) {
    if (winner) {
      const loser = winner === 'X' ? 'O' : 'X';
      this.turnIndicator.textContent = `${winner} Wins! ${loser} Loses!`;
    } else {
      this.turnIndicator.textContent = "It's a Draw!";
    }
    this.gameBoard.classList.add('game-ended');
  }

  showOnlineGameResult(isWinner) {
    this.turnIndicator.textContent = isWinner ? 
      "You Win!" : 
      "Better luck next time!";
    this.gameBoard.classList.add('game-ended');
    this.startReturnToMenuCountdown();
  }

  startReturnToMenuCountdown() {
    let countdown = 5;
    const countdownElement = document.createElement('div');
    countdownElement.classList.add('countdown');
    this.gameWrapper.appendChild(countdownElement);

    const updateCountdown = () => {
      countdownElement.textContent = `Returning to menu in ${countdown}...`;
      countdown--;
      
      if (countdown >= 0) {
        setTimeout(updateCountdown, 1000);
      } else {
        this.game.returnToMenu();
      }
    };

    updateCountdown();
  }

  removeCountdown() {
    const countdownElement = document.querySelector('.countdown');
    if (countdownElement) {
      countdownElement.remove();
    }
  }

  resetBoard() {
    this.gameBoard.classList.remove('game-ended');
    this.gameBoard.querySelectorAll('.cell').forEach(cell => {
      cell.textContent = '';
      cell.style.color = '';
      cell.innerHTML = '';
    });
  }

  showChallengeModal(username, onAccept, onDecline) {
    const modal = document.createElement('div');
    modal.classList.add('challenge-modal');
  
    const message = document.createElement('p');
    message.textContent = `${username} has challenged you to a game!`;
  
    const buttons = document.createElement('div');
    buttons.classList.add('challenge-buttons');
  
    const acceptBtn = document.createElement('button');
    acceptBtn.textContent = 'Accept';
    acceptBtn.onclick = () => {
      modal.remove();
      onAccept();
    };
  
    const declineBtn = document.createElement('button');
    declineBtn.textContent = 'Decline';
    declineBtn.onclick = () => {
      modal.remove();
      onDecline();
    };
  
    buttons.appendChild(acceptBtn);
    buttons.appendChild(declineBtn);
  
    modal.appendChild(message);
    modal.appendChild(buttons);
  
    document.body.appendChild(modal);
  }

  showMessage(text) {
    const message = document.createElement('div');
    message.classList.add('message');
    message.textContent = text;
    this.waitingScreen.appendChild(message);
    setTimeout(() => message.remove(), 3000);
  }

  hideMessage() {
    const message = document.querySelector('.message');
    if (message) message.remove();
  }
}