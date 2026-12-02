// Ember Words — screenshot scenes for shots.json.
//
// When the page loads with ?shot=start|play|end&seed=1, this builds a fixed
// game state for that scene and renders it, with no timer running, so the
// screenshots are reproducible renders of the game's own code. Without a
// ?shot= parameter it does nothing and live play takes over.
//
//   start — the how-to-play screen: rules, controls, ranks and the twist.
//   play  — mid-round: a word half-built on heated tiles, score on the board.
//   end   — the round over: final score, rank and best word.

function buildShotGame(shot, seed) {
  const E = window.EmberWords;
  const game = E.createGame(seed);

  if (shot === 'start') {
    // A fresh rack, how-to overlay up.
    game.phase = 'howto';
    game.message = 'Light the forge when you are ready.';
    game.messageKind = 'info';
    return game;
  }

  if (shot === 'play') {
    // A rack where a real word is half-built: BLAZE on the last four tiles,
    // with the heat ladder visible across the rack.
    game.rack = [
      { letter: 'F', heat: 2 },
      { letter: 'I', heat: 1 },
      { letter: 'R', heat: 0 },
      { letter: 'E', heat: 1 },
      { letter: 'B', heat: 0 },
      { letter: 'L', heat: 1 },
      { letter: 'A', heat: 2 },
      { letter: 'Z', heat: 0 },
    ];
    game.current = [4, 5, 6, 7]; // B L A Z E, one letter to go
    game.score = 87;
    game.timeLeft = 47;
    game.phase = 'playing';
    game.words = [
      { word: 'FIRE', points: 18 },
      { word: 'EMBER', points: 26 },
      { word: 'SPARK', points: 21 },
      { word: 'ASH', points: 9 },
    ];
    game.bestWord = { word: 'EMBER', points: 26 };
    game.burned = 1;
    game.message = 'Forged EMBER for 26 points! E warm, M warm, B warm, E warm, R warm.';
    game.messageKind = 'good';
    return game;
  }

  if (shot === 'end') {
    game.rack = [
      { letter: 'M', heat: 1 },
      { letter: 'A', heat: 0 },
      { letter: 'S', heat: 2 },
      { letter: 'T', heat: 0 },
      { letter: 'E', heat: 1 },
      { letter: 'R', heat: 0 },
      { letter: 'F', heat: 0 },
      { letter: 'L', heat: 0 },
    ];
    game.score = 214;
    game.timeLeft = 0;
    game.phase = 'over';
    game.words = [
      { word: 'FIRE', points: 18 },
      { word: 'EMBER', points: 26 },
      { word: 'SPARK', points: 21 },
      { word: 'ASH', points: 9 },
      { word: 'BLAZE', points: 42 },
      { word: 'FORGE', points: 31 },
      { word: 'SMITH', points: 28 },
      { word: 'GLOW', points: 19 },
    ];
    game.bestWord = { word: 'BLAZE', points: 42 };
    game.burned = 3;
    game.message = 'Time! The forge cools — 214 points, Legend rank.';
    game.messageKind = 'good';
    return game;
  }

  return null;
}

// Returns the canned game for this URL, or null when no ?shot= is given.
function applyShot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot !== 'start' && shot !== 'play' && shot !== 'end') return null;
  const seed = Number(params.get('seed') || '1');
  const game = buildShotGame(shot, Number.isFinite(seed) ? seed : 1);
  window.EmberWordsRender.renderAll(game);
  return game;
}

window.EmberShots = { applyShot, buildShotGame };
