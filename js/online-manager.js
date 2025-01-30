export class OnlineManager {
  constructor(game) {
    this.game = game;
    this.room = null;
    this.gameStartTimeout = null;
  }

  async initialize() {
    this.room = new WebsimSocket();
    await this.setupWebSocket();
  }

  async setupWebSocket() {
    this.room.onmessage = (event) => {
      const data = event.data;
      
      switch (data.type) {
        case 'connected':
          console.log('Player joined:', data.username);
          this.checkGameStart();
          break;
          
        case 'disconnected':
          this.handlePlayerLeft(data);
          break;
          
        case 'game_start':
          this.handleGameStart();
          break;
          
        case 'move':
          this.handleOpponentMove(data);
          break;
      }
    };
  }

  checkGameStart() {
    const connectedPeers = Object.keys(this.room.party.peers);
    
    if (connectedPeers.length === 2) {
      // Both players are here - have the first player (by sorted ID) start the game
      const sortedPeerIds = connectedPeers.sort();
      if (sortedPeerIds[0] === this.room.party.client.id) {
        if (this.gameStartTimeout) {
          clearTimeout(this.gameStartTimeout);
        }
        
        this.gameStartTimeout = setTimeout(() => {
          this.room.send({ type: 'game_start' });
          this.startGame();
        }, 1000);
      }
    } else if (connectedPeers.length > 2) {
      // Too many players - return to menu
      this.game.ui.turnIndicator.textContent = "Room is full. Please try again.";
      this.cleanup();
      setTimeout(() => this.game.returnToMenu(), 2000);
    }
  }

  handleGameStart() {
    if (this.game.gameEnded) return;
    
    const peerIds = Object.keys(this.room.party.peers).sort();
    if (peerIds.length === 2) {
      this.startGame();
    }
  }

  startGame() {
    this.game.ui.showGame();
    const peerIds = Object.keys(this.room.party.peers).sort();
    this.game.currentTurn = peerIds[0];
    this.game.resetGame();
    this.game.ui.updateScoreDisplay(this.room);
    this.game.ui.updateTurnIndicator(this.game.currentTurn);
  }

  handlePlayerLeft(data) {
    if (!this.game.isOnlineGame) return;
    
    this.game.gameEnded = true;
    this.game.ui.turnIndicator.textContent = "Opponent left the game";
    this.game.ui.gameBoard.classList.add('game-ended');
    
    setTimeout(() => {
      this.game.returnToMenu();
    }, 3000);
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
    await this.game.scoreManager.updatePlayerScore(this.room, isWinner);
    this.game.ui.showOnlineGameResult(isWinner);
  }

  cleanup() {
    if (this.gameStartTimeout) {
      clearTimeout(this.gameStartTimeout);
    }
    if (this.room) {
      this.room.close();
      this.room = null;
    }
  }
}