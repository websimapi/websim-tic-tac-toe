export class ScoreManager {
  async updatePlayerScore(room, isWinner) {
    const opponentId = Object.keys(room.party.peers)
      .find(id => id !== room.party.client.id);
    const scores = await room.collection('player_scores')
      .filter({ username: room.party.peers[opponentId].username })
      .getList();
    
    const playerScores = await room.collection('player_scores')
      .filter({ username: room.party.client.username })
      .getList();
    
    if (scores.length === 0 || playerScores.length === 0) return;
    
    const opponentScore = scores[0];
    const playerScore = playerScores[0];
    
    const scoreDifference = Math.abs(playerScore.score - opponentScore.score);
    let playerScoreChange = 0;
    
    if (scoreDifference <= 50) {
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
    }
    
    return playerScoreChange;
  }

  async showMainMenuScore() {
    const tempRoom = new WebsimSocket();
    const scores = await tempRoom.collection('player_scores').filter({
      username: tempRoom.party.client.username
    }).getList();
    
    if (scores.length === 0) {
      await tempRoom.collection('player_scores').create({
        username: tempRoom.party.client.username,
        score: 100
      });
    }

    const scoreElement = document.getElementById('user-score');
    if (scores.length > 0) {
      scoreElement.textContent = `Your Score: ${scores[0].score}`;
      scoreElement.classList.remove('hidden');
    }
    
    tempRoom.close();
  }
}