class TicTacToeGame {
  constructor() {
    this.mainMenu = document.getElementById('main-menu');
    this.waitingScreen = document.getElementById('waiting-screen');
    this.gameWrapper = document.getElementById('game-wrapper');
    this.turnIndicator = document.querySelector('.turn-indicator');
    this.gameBoard = document.querySelector('.game-board');
    this.boardState = Array(9).fill('');
    this.gameEnded = false;
    this.isOnlineGame = false;
    this.currentTurn = null;
    this.player1 = null;
    this.player2 = null;
    this.room = null;

    this.setupEventListeners();
  }

  setupEventListeners() {
    document.getElementById('local-game').addEventListener('click', () => this.startLocalGame());
    document.getElementById('online-game').addEventListener('click', () => this.startOnlineGame());
    
    this.gameBoard.querySelectorAll('.cell').forEach(cell => {
      cell.addEventListener('click', () => {
        const index = parseInt(cell.dataset.index);
        this.handleMove(index);
      });
    });
  }

  setupWebSocket() {
    this.room = new WebsimSocket();
    this.room.onmessage = (event) => {
      const data = event.data;
      switch (data.type) {
        case 'connected':
          this.handlePlayerJoined(data);
          break;
        case 'disconnected':
          this.handlePlayerLeft(data);
          break;
        case 'move':
          this.handleOpponentMove(data);
          break;
      }
    };
  }

  startLocalGame() {
    this.isOnlineGame = false;
    this.mainMenu.classList.add('hidden');
    this.gameWrapper.classList.remove('hidden');
    this.resetGame();
    this.currentTurn = 'X';
    this.updateTurnIndicator();
  }

  async startOnlineGame() {
    this.isOnlineGame = true;
    this.mainMenu.classList.add('hidden');
    this.waitingScreen.classList.remove('hidden');
    
    // Initialize WebSocket connection when starting online game
    this.setupWebSocket();
    
    // Wait for another player
    const unsubscribe = this.room.party.subscribe((peers) => {
      const connectedPlayers = Object.keys(peers).length;
      if (connectedPlayers === 2) {
        unsubscribe();
        this.startOnlineMatch(peers);
      }
    });
  }

  startOnlineMatch(peers) {
    this.waitingScreen.classList.add('hidden');
    this.gameWrapper.classList.remove('hidden');
    
    const peerIds = Object.keys(peers);
    [this.player1, this.player2] = peerIds.sort(); // Ensure consistent player order
    
    this.resetGame();
    this.currentTurn = this.player1;
    this.updateTurnIndicator();
  }

  handlePlayerJoined(data) {
    if (this.isOnlineGame) {
      this.updateTurnIndicator();
    }
  }

  handlePlayerLeft(data) {
    if (this.isOnlineGame && !this.gameEnded) {
      this.gameEnded = true;
      this.turnIndicator.textContent = "Opponent left the game";
      this.gameBoard.classList.add('game-ended');
    }
  }

  handleMove(index) {
    if (this.boardState[index] || this.gameEnded) return;
    
    if (this.isOnlineGame) {
      if (this.room.party.client.id !== this.currentTurn) return;
      
      this.makeMove(index, this.currentTurn);
      this.room.send({
        type: 'move',
        index,
        player: this.currentTurn
      });
    } else {
      this.makeMove(index, this.currentTurn);
    }
  }

  handleOpponentMove(data) {
    if (this.isOnlineGame && data.player !== this.room.party.client.id) {
      this.makeMove(data.index, data.player);
    }
  }

  makeMove(index, player) {
    const cell = this.gameBoard.children[index];
    
    this.boardState[index] = player;
    
    // Clear existing content
    cell.innerHTML = '';
    
    // Add player avatar
    if (this.isOnlineGame) {
      const avatar = document.createElement('img');
      avatar.src = `https://images.websim.ai/avatar/${this.room.party.peers[player].username}`;
      cell.appendChild(avatar);
    } else {
      cell.textContent = player;
      cell.style.color = player === 'X' ? 'black' : 'red';
    }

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

    this.currentTurn = this.isOnlineGame ? 
      (this.currentTurn === this.player1 ? this.player2 : this.player1) :
      (this.currentTurn === 'X' ? 'O' : 'X');
    
    this.updateTurnIndicator();
  }

  updateTurnIndicator() {
    if (this.isOnlineGame) {
      const isMyTurn = this.room.party.client.id === this.currentTurn;
      this.turnIndicator.textContent = isMyTurn ? "Your Turn" : "Opponent's Turn";
    } else {
      this.turnIndicator.textContent = `${this.currentTurn}'s Turn`;
    }
    this.turnIndicator.dataset.player = this.currentTurn;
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

  showResult(winner) {
    if (winner) {
      if (this.isOnlineGame) {
        const isWinner = this.room.party.client.id === winner;
        this.turnIndicator.textContent = isWinner ? 
          "You Win! 🎉" : 
          "Better luck next time! 🤞";
      } else {
        const loser = winner === 'X' ? 'O' : 'X';
        this.turnIndicator.textContent = `${winner} Wins! 🎉  ${loser} 🤞`;
      }
    } else {
      this.turnIndicator.textContent = "It's a Draw! 🤝";
    }
    this.gameBoard.classList.add('game-ended');
  }

  resetGame() {
    this.boardState = Array(9).fill('');
    this.gameEnded = false;
    this.gameBoard.classList.remove('game-ended');
    this.gameBoard.querySelectorAll('.cell').forEach(cell => {
      cell.textContent = '';
      cell.style.color = '';
      cell.innerHTML = '';
    });
  }
}

// Initialize the game when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new TicTacToeGame();
});