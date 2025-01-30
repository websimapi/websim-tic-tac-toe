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

    // Add new properties
    this.scoreAnimationTimeout = null;
    this.returnToMenuTimeout = null;
    this.gameStartTimeout = null;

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
          // A new player joined
          console.log('Player joined:', data.username);
          break;
          
        case 'disconnected':
          // Handle opponent disconnection
          if (this.isOnlineGame) {
            this.handlePlayerLeft(data);
          }
          break;
          
        case 'game_start':
          // Start the game if we have exactly 2 players
          if (Object.keys(this.room.party.peers).length === 2) {
            this.startOnlineMatchWithPlayers(this.room.party.peers);
          }
          break;
          
        case 'move':
          // Handle opponent moves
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
    
    // Setup websocket and initialize scores
    this.setupWebSocket();
    await this.initializePlayerScore();

    // Reset game state
    this.resetGame();
    
    // Watch for peer changes and handle matchmaking
    const handlePeerChanges = (peers) => {
      const connectedPeers = Object.keys(peers);
      
      if (connectedPeers.length === 2) {
        // Both players are here - start the game
        if (this.gameStartTimeout) {
          clearTimeout(this.gameStartTimeout);
        }
        
        // Deterministic way to decide who sends the game_start event
        const sortedPeerIds = connectedPeers.sort();
        if (sortedPeerIds[0] === this.room.party.client.id) {
          // Add slight delay to ensure both clients are ready
          this.gameStartTimeout = setTimeout(() => {
            this.room.send({
              type: 'game_start'
            });
            this.startOnlineMatchWithPlayers(peers);
          }, 1000);
        }
      } else if (connectedPeers.length > 2) {
        // Too many players - disconnect and show error
        this.turnIndicator.textContent = "Room is full. Please try again.";
        this.room.close();
        setTimeout(() => this.returnToMenu(), 2000);
      }
    };

    // Subscribe to peer changes for matchmaking
    this.room.party.subscribe(handlePeerChanges);
  }

  startOnlineMatchWithPlayers(peers) {
    if (!this.isOnlineGame || this.gameEnded) return;

    // Hide waiting screen, show game
    this.waitingScreen.classList.add('hidden');
    this.gameWrapper.classList.remove('hidden');
    
    // Get peer IDs in consistent order
    const peerIds = Object.keys(peers).sort();
    
    if (peerIds.length !== 2) {
      console.error('Invalid number of players:', peerIds.length);
      return;
    }
    
    // First player in sorted order goes first
    this.currentTurn = peerIds[0];
    
    // Reset game state
    this.resetGame();
    
    // Update UI
    this.updateScoreDisplay();
    this.updateTurnIndicator();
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
      const scores = await this.room.collection('player_scores')
        .filter({ username: this.room.party.peers[opponentId].username })
        .getList();
      
      const opponentScore = scores[0]?.score || 100;
      
      scoreDisplay.innerHTML = `
        <div class="player-score your-score">
          <div class="username">${this.room.party.client.username}</div>
          <div class="score">${this.playerScore.score}</div>
          <div class="score-change"></div>
        </div>
        <div class="player-score opponent-score">
          <div class="username">${this.room.party.peers[opponentId].username}</div>
          <div class="score">${opponentScore}</div>
          <div class="score-change"></div>
        </div>
      `;
    } catch (error) {
      console.error('Error updating score display:', error);
    }
  }

  async updatePlayerScore(isWinner) {
    if (!this.isOnlineGame) return;

    const opponentId = Object.keys(this.room.party.peers)
      .find(id => id !== this.room.party.client.id);
    const opponentScores = await this.room.collection('player_scores')
      .filter({ username: this.room.party.peers[opponentId].username })
      .getList();
    
    if (opponentScores.length === 0) return;
    const opponentScore = opponentScores[0];

    const scoreDifference = Math.abs(this.playerScore.score - opponentScore.score);
    let playerScoreChange = 0;
    
    // Only update scores if the score difference is 50 or less
    if (scoreDifference <= 50) {
      if (isWinner) {
        playerScoreChange = 2;
        await this.room.collection('player_scores').update(this.playerScore.id, {
          score: this.playerScore.score + 2
        });
      } else {
        playerScoreChange = -1;
        await this.room.collection('player_scores').update(this.playerScore.id, {
          score: this.playerScore.score - 1
        });
      }
    }

    // Animate score changes
    this.animateScoreChange(playerScoreChange, isWinner ? -1 : 2);
    
    // Start countdown to return to menu
    this.startReturnToMenuCountdown();
  }

  animateScoreChange(playerChange, opponentChange) {
    const yourScoreChange = document.querySelector('.your-score .score-change');
    const opponentScoreChange = document.querySelector('.opponent-score .score-change');

    if (playerChange !== 0) {
      yourScoreChange.textContent = playerChange > 0 ? `+${playerChange}` : playerChange;
      yourScoreChange.classList.add('score-change-animate', playerChange > 0 ? 'positive' : 'negative');
    } else {
      yourScoreChange.textContent = '+0';
      yourScoreChange.classList.add('score-change-animate', 'neutral');
    }

    if (opponentChange !== 0) {
      opponentScoreChange.textContent = opponentChange > 0 ? `+${opponentChange}` : opponentChange;
      opponentScoreChange.classList.add('score-change-animate', opponentChange > 0 ? 'positive' : 'negative');
    } else {
      opponentScoreChange.textContent = '+0';
      opponentScoreChange.classList.add('score-change-animate', 'neutral');
    }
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
        this.returnToMenu();
      }
    };

    updateCountdown();
  }

  handlePlayerLeft(data) {
    if (!this.isOnlineGame) return;
    
    this.gameEnded = true;
    this.turnIndicator.textContent = "Opponent left the game";
    this.gameBoard.classList.add('game-ended');
    
    // Return to menu after delay
    if (this.returnToMenuTimeout) {
      clearTimeout(this.returnToMenuTimeout);
    }
    
    this.returnToMenuTimeout = setTimeout(() => {
      this.returnToMenu();
    }, 3000);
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
          "You Win!" : 
          "Better luck next time!";
      } else {
        const loser = winner === 'X' ? 'O' : 'X';
        this.turnIndicator.textContent = `${winner} Wins! ${loser}`;
      }
    } else {
      this.turnIndicator.textContent = "It's a Draw!";
      if (this.isOnlineGame) {
        this.startReturnToMenuCountdown();
      }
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

  returnToMenu() {
    this.gameWrapper.classList.add('hidden');
    this.mainMenu.classList.remove('hidden');
    this.resetGame();
    
    if (this.isOnlineGame) {
      this.room.close();
      this.room = null;
      this.isOnlineGame = false;
    }

    // Remove countdown element if it exists
    const countdownElement = document.querySelector('.countdown');
    if (countdownElement) {
      countdownElement.remove();
    }
  }

  async showMainMenuScore() {
    const scoreElement = document.getElementById('user-score');
    if (!scoreElement) return;

    const scores = await this.room.collection('player_scores').filter({
      username: this.room.party.client.username
    }).getList();

    if (scores.length > 0) {
      scoreElement.textContent = `Your Score: ${scores[0].score}`;
      scoreElement.classList.remove('hidden');
    }
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const game = new TicTacToeGame();
  
  // Setup temporary WebSocket just to get and show the user's score
  const tempRoom = new WebsimSocket();
  const scores = await tempRoom.collection('player_scores').filter({
    username: tempRoom.party.client.username
  }).getList();
  
  if (scores.length > 0) {
    const scoreElement = document.getElementById('user-score');
    scoreElement.textContent = `Your Score: ${scores[0].score}`;
    scoreElement.classList.remove('hidden');
  }
  
  tempRoom.close();
});