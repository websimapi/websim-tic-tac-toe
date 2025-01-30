export class ScoreManager {
  async updatePlayerScore(room, isWinner) {
    // Only update scores if it's not a draw (isWinner is not null)
    if (isWinner === null) return 0;
    
    try {
      const opponentId = Object.keys(room.party.peers)
        .find(id => id !== room.party.client.id);

      if (!opponentId) return 0;

      // Get both players' scores
      const scores = await room.collection('player_scores')
        .filter({ username: room.party.peers[opponentId].username })
        .getList();
      
      const playerScores = await room.collection('player_scores')
        .filter({ username: room.party.client.username })
        .getList();
      
      // If either player doesn't have a score record, create one
      if (scores.length === 0) {
        await room.collection('player_scores').create({
          username: room.party.peers[opponentId].username,
          score: 100
        });
        return 0;
      }

      if (playerScores.length === 0) {
        await room.collection('player_scores').create({
          username: room.party.client.username,
          score: 100
        });
        return 0;
      }
      
      const opponentScore = scores[0];
      const playerScore = playerScores[0];
      
      // Calculate score change based on win/loss
      let playerScoreChange = 0;
      
      if (isWinner) {
        playerScoreChange = 2;
        await room.collection('player_scores').update(playerScore.id, {
          score: playerScore.score + 2
        });
      } else {
        playerScoreChange = -1;
        await room.collection('player_scores').update(playerScore.id, {
          score: playerScore.score - 1
        });
      }
      
      return playerScoreChange;
    } catch (error) {
      console.error('Error updating player score:', error);
      return 0;
    }
  }

  async showMainMenuScore() {
    try {
      const tempRoom = new WebsimSocket();
      const scores = await tempRoom.collection('player_scores')
        .filter({ username: tempRoom.party.client.username })
        .getList();
      
      // Create initial score record if none exists
      if (scores.length === 0) {
        await tempRoom.collection('player_scores').create({
          username: tempRoom.party.client.username,
          score: 100
        });
        // Query again to get the newly created score
        const newScores = await tempRoom.collection('player_scores')
          .filter({ username: tempRoom.party.client.username })
          .getList();
          
        if (newScores.length > 0) {
          this.updateScoreDisplay(newScores[0].score);
        }
      } else {
        this.updateScoreDisplay(scores[0].score);
      }
      
      tempRoom.close();
    } catch (error) {
      console.error('Error showing main menu score:', error);
    }
  }

  updateScoreDisplay(score) {
    const scoreElement = document.getElementById('user-score');
    if (scoreElement) {
      scoreElement.textContent = `Your Score: ${score}`;
      scoreElement.classList.remove('hidden');
    }
  }
}