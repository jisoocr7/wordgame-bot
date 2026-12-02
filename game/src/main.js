// Ember Words — wiring: keyboard, mouse, clock and buttons.
//
// main.js is the last script the page loads. It asks shots.js first: a
// ?shot= URL gets a frozen screenshot scene and no timer. Otherwise it
// starts a live 90-second round and runs the clock.

(function main() {
  const E = window.EmberWords;
  const R = window.EmberWordsRender;

  // Screenshot scenes take over completely: fixed state, no clock.
  const shotGame = window.EmberShots.applyShot();
  if (shotGame !== null) return;

  const game = E.createGame();
  let timerId = null;

  function startClock() {
    if (timerId !== null) return;
    timerId = window.setInterval(() => {
      const ended = E.tick(game);
      R.renderAll(game);
      if (ended) {
        window.clearInterval(timerId);
        timerId = null;
      }
    }, 1000);
  }

  function stopClock() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function forge() {
    if (game.phase !== 'playing') return;
    E.forgeWord(game);
    R.renderAll(game);
  }

  document.getElementById('startBtn').addEventListener('click', () => {
    E.startGame(game);
    R.renderAll(game);
    startClock();
  });

  document.getElementById('againBtn').addEventListener('click', () => {
    stopClock();
    const fresh = E.createGame();
    // Swap the fresh game's state into the live one so every handler
    // keeps pointing at the same object.
    Object.assign(game, fresh);
    E.startGame(game);
    R.renderAll(game);
    startClock();
  });

  document.getElementById('forgeBtn').addEventListener('click', forge);

  document.getElementById('clearBtn').addEventListener('click', () => {
    E.clearCurrent(game);
    R.renderAll(game);
  });

  document.getElementById('helpBtn').addEventListener('click', () => {
    game.phase = 'howto';
    R.renderAll(game);
  });

  document.addEventListener('keydown', (event) => {
    if (game.phase !== 'playing') {
      if (event.key === 'Enter' && game.phase === 'howto') {
        document.getElementById('startBtn').click();
      }
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      forge();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      E.unpickLast(game);
      R.renderAll(game);
    } else if (event.key === 'Escape') {
      E.clearCurrent(game);
      R.renderAll(game);
    } else if (/^[a-zA-Z]$/.test(event.key)) {
      if (E.pickLetter(game, event.key.toUpperCase())) R.renderAll(game);
    }
  });

  R.renderAll(game);
})();
