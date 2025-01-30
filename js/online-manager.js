export class OnlineManager {
  constructor(game) {
    this.game = game;
    this.room = null;
    this.gameStartTimeout = null;
    this.challengeState = null; // 'sent', 'received', or null
    this.challengedUserId = null;
  }

  async initialize() {
    this.room = new WebsimSocket();
    await this.setupWebSocket();
    await this.showOnlinePlayers();
  }

  async setupWebSocket() {
    this.room.onmessage = (event) => {
      const data = event.data;
      
      switch (data.type) {
        case 'connected':
          console.log('Player joined:', data.username);
          this.updateOnlinePlayers();
          break;
          
        case 'disconnected':
          this.handlePlayerLeft(data);
          this.updateOnlinePlayers();
          break;
          
        case 'challenge':
          this.handleChallenge(data);
          break;
          
        case 'challenge_accepted':
          this.handleChallengeAccepted(data);
          break;
          
        case 'challenge_declined':
          this.handleChallengeDeclined(data);
          break;
          
        case 'move':
          this.handleOpponentMove(data);
          break;
      }
    };
  }

  async showOnlinePlayers() {
    const playerList = document.querySelector('.player-list');
    if (!playerList) return;
    
    playerList.innerHTML = '<h2>Online Players</h2>';
    this.updateOnlinePlayers();
  }

  updateOnlinePlayers() {
    const playerList = document.querySelector('.player-list');
    if (!playerList) return;

    // Clear existing player list content except the header
    const header = playerList.querySelector('h2');
    playerList.innerHTML = '';
    if (header) playerList.appendChild(header);

    for (const [peerId, peer] of Object.entries(this.room.party.peers)) {
      if (peerId === this.room.party.client.id) continue;

      const playerElement = document.createElement('div');
      playerElement.classList.add('online-player');
      
      const avatar = document.createElement('img');
      avatar.src = `https://images.websim.ai/avatar/${peer.username}`;
      avatar.classList.add('player-avatar');
      
      const username = document.createElement('span');
      username.textContent = peer.username;
      
      const challengeBtn = document.createElement('button');
      challengeBtn.textContent = 'Challenge';
      challengeBtn.onclick = () => this.sendChallenge(peerId);
      
      if (this.challengeState === 'sent' && this.challengedUserId === peerId) {
        challengeBtn.disabled = true;
        challengeBtn.textContent = 'Challenge Sent';
      }

      playerElement.appendChild(avatar);
      playerElement.appendChild(username);
      playerElement.appendChild(challengeBtn);
      playerList.appendChild(playerElement);
    }

    if (playerList.children.length === (header ? 1 : 0)) {
      playerList.innerHTML = '<h2>Online Players</h2><div class="no-players">No other players online</div>';
    }
  }

  sendChallenge(peerId) {
    this.challengeState = 'sent';
    this.challengedUserId = peerId;
    this.room.send({
      type: 'challenge',
      to: peerId
    });
    this.updateOnlinePlayers();
  }

  handleChallenge(data) {
    if (this.challengeState) return; // Already in a challenge
    
    this.challengeState = 'received';
    this.challengedUserId = data.clientId;
    
    const challenger = this.room.party.peers[data.clientId];
    this.game.ui.showChallengeModal(challenger.username, 
      () => this.acceptChallenge(data.clientId),
      () => this.declineChallenge(data.clientId)
    );
  }

  acceptChallenge(challengerId) {
    this.room.send({
      type: 'challenge_accepted',
      to: challengerId
    });
    this.startGame();
  }

  declineChallenge(challengerId) {
    this.room.send({
      type: 'challenge_declined',
      to: challengerId
    });
    this.challengeState = null;
    this.challengedUserId = null;
    this.updateOnlinePlayers();
  }

  handleChallengeAccepted(data) {
    if (data.clientId === this.challengedUserId) {
      this.startGame();
    }
  }

  handleChallengeDeclined(data) {
    if (data.clientId === this.challengedUserId) {
      this.challengeState = null;
      this.challengedUserId = null;
      this.updateOnlinePlayers();
      this.game.ui.showMessage("Challenge declined");
    }
  }

  startGame() {
    this.game.ui.showGame();
    const peerIds = [this.room.party.client.id, this.challengedUserId].sort();
    this.game.currentTurn = peerIds[0];
    this.game.resetGame();
    this.game.ui.updateScoreDisplay(this.room);
    this.game.ui.updateTurnIndicator(this.game.currentTurn);
  }

  handlePlayerLeft(data) {
    if (data.clientId === this.challengedUserId) {
      this.challengeState = null;
      this.challengedUserId = null;
      this.game.ui.hideMessage();
      this.updateOnlinePlayers();
      
      if (this.game.isOnlineGame) {
        this.game.gameEnded = true;
        this.game.ui.turnIndicator.textContent = "Opponent left the game";
        this.game.ui.gameBoard.classList.add('game-ended');
        setTimeout(() => this.game.returnToMenu(), 3000);
      }
    }
  }

  sendMove(index) {
    this.room.send({
      type: 'move',
      index,
      player: this.room.party.client.id
    });
  }

  handleOpponentMove(data) {
    if (data.player !== this.room.party.client.id) {
      this.game.makeMove(data.index, data.player);
    }
  }

  async handleGameEnd(winner) {
    const isWinner = winner === this.room.party.client.id;
    // Pass null for draw, true for win, false for loss
    const scoreChange = await this.game.scoreManager.updatePlayerScore(
      this.room, 
      winner === null ? null : isWinner
    );
    
    // Update the score display with animation
    const scoreDisplay = document.querySelector('.score-display');
    if (scoreDisplay) {
      const playerScoreChange = scoreDisplay.querySelector('.your-score .score-change');
      if (playerScoreChange) {
        playerScoreChange.textContent = scoreChange > 0 ? `+${scoreChange}` : scoreChange;
        playerScoreChange.className = 'score-change score-change-animate ' + 
          (scoreChange > 0 ? 'positive' : scoreChange < 0 ? 'negative' : 'neutral');
      }
    }

    this.game.ui.showOnlineGameResult(isWinner);
    this.game.ui.updateScoreDisplay(this.room);
  }

  cleanup() {
    if (this.gameStartTimeout) {
      clearTimeout(this.gameStartTimeout);
    }
    if (this.room) {
      this.room.close();
      this.room = null;
    }
    this.challengeState = null;
    this.challengedUserId = null;
  }
}