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
    this.room = null;
    this.playerScore = null;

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
        case 'game_start':
          this.startOnlineMatchWithPlayers(this.room.party.peers);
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
    
    this.setupWebSocket();
    await this.initializePlayerScore();
    
    const checkAndStartGame = (peers) => {
      const connectedPlayers = Object.keys(peers).length;
      if (connectedPlayers === 2) {
        // First player to join sends the game_start event
        const peerIds = Object.keys(peers).sort();
        if (peerIds[0] === this.room.party.client.id) {
          this.room.send({
            type: 'game_start'
          });
        }
      }
    };

    // Subscribe to peer changes
    this.room.party.subscribe(checkAndStartGame);
  }

  async initializePlayerScore() {
    const scores = await this.room.collection('player_scores').filter({
      username: this.room.party.client.username
    }).getList();

    if (scores.length === 0) {
      // Initialize new player with 100 points
      this.playerScore = await this.room.collection('player_scores').create({
        username: this.room.party.client.username,
        score: 100
      });
    } else {
      this.playerScore = scores[0];
    }

    // Subscribe to score updates
    this.room.collection('player_scores').subscribe((scores) => {
      this.updateScoreDisplay();
    });
  }

  async updateScoreDisplay() {
    if (!this.isOnlineGame) return;

    const scoreDisplay = document.querySelector('.score-display');
    scoreDisplay.classList.remove('hidden');

    // Get opponent's ID
    const opponentId = Object.keys(this.room.party.peers)
      .find(id => id !== this.room.party.client.id);
    
    if (!opponentId) return;

    try {
      // Get opponent's score - using await since getList returns a promise
      const scores = await this.room.collection('player_scores')
        .filter({ username: this.room.party.peers[opponentId].username })
        .getList();
      
      const opponentScore = scores[0]?.score || 100;
      
      scoreDisplay.innerHTML = `
        <div class="your-score">Your Score: ${this.playerScore.score}</div>
        <div class="opponent-score">Opponent Score: ${opponentScore}</div>
      `;
    } catch (error) {
      console.error('Error updating score display:', error);
    }
  }

  async updatePlayerScore(isWinner) {
    if (!this.isOnlineGame) return;

    // Get opponent's score
    const opponentId = Object.keys(this.room.party.peers)
      .find(id => id !== this.room.party.client.id);
    const opponentScores = await this.room.collection('player_scores')
      .filter({ username: this.room.party.peers[opponentId].username })
      .getList();
    
    if (opponentScores.length === 0) return;
    const opponentScore = opponentScores[0];

    // Calculate score difference
    const scoreDifference = Math.abs(this.playerScore.score - opponentScore.score);

    // Only update scores if the difference is less than 50
    if (scoreDifference <= 50) {
      if (isWinner) {
        await this.room.collection('player_scores').update(this.playerScore.id, {
          score: this.playerScore.score + 2
        });
      } else {
        await this.room.collection('player_scores').update(this.playerScore.id, {
          score: this.playerScore.score - 1
        });
      }
    }
  }

  startOnlineMatchWithPlayers(peers) {
    this.waitingScreen.classList.add('hidden');
    this.gameWrapper.classList.remove('hidden');
    
    // Sort peer IDs to ensure consistent order for both players
    const peerIds = Object.keys(peers).sort();
    
    // First player in sorted list goes first
    this.currentTurn = peerIds[0];
    
    this.resetGame();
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

  isMyTurn() {
    if (!this.isOnlineGame) return true;
    return this.currentTurn === this.room.party.client.id;
  }

  handleMove(index) {
    if (this.boardState[index] || this.gameEnded || !this.isMyTurn()) return;
    
    if (this.isOnlineGame) {
      this.makeMove(index, this.room.party.client.id);
      this.room.send({
        type: 'move',
        index,
        player: this.room.party.client.id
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
    if (this.boardState[index] || this.gameEnded) return;

    const cell = this.gameBoard.children[index];
    this.boardState[index] = player;
    
    cell.innerHTML = '';
    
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

    // Switch turns
    if (this.isOnlineGame) {
      const peerIds = Object.keys(this.room.party.peers).sort();
      this.currentTurn = peerIds[0] === this.currentTurn ? peerIds[1] : peerIds[0];
    } else {
      this.currentTurn = this.currentTurn === 'X' ? 'O' : 'X';
    }
    
    this.updateTurnIndicator();
  }

  updateTurnIndicator() {
    if (this.isOnlineGame) {
      this.turnIndicator.textContent = this.isMyTurn() ? "Your Turn" : "Opponent's Turn";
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

  async showResult(winner) {
    if (winner) {
      if (this.isOnlineGame) {
        const isWinner = this.room.party.client.id === winner;
        await this.updatePlayerScore(isWinner);
        this.turnIndicator.textContent = isWinner ? 
          "You Win! " : 
          "Better luck next time! ";
      } else {
        const loser = winner === 'X' ? 'O' : 'X';
        this.turnIndicator.textContent = `${winner} Wins!  ${loser} `;
      }
    } else {
      this.turnIndicator.textContent = "It's a Draw! ";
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

document.addEventListener('DOMContentLoaded', () => {
  new TicTacToeGame();
});