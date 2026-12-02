// Boot and the one loop: keyboard and tile clicks build the word, Enter forges it, and a
// timer ticks the 90-second round down. The game moves between three screens: title
// (with the how-to-play panel), play and round over.
//
// ?seed=N fixes the rack. ?shot=start|play|end (with &seed=N) stages that scene instead
// of running the loop, paints it once and sets window.__shotReady for a screenshot.
import { ROUND_SECONDS, clearWord, createGame, currentWord, forgeWord, tick, undoTile, useTile } from './engine.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'ember-words.best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const renderer = createRenderer();
let game = createGame(seed);
let best = readBest();
let playing = false;
let lastTick = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function startRound() {
  game = createGame(Math.floor(Math.random() * 4294967296));
  playing = true;
  lastTick = performance.now();
  renderer.hideTitle();
  renderer.hideEnd();
  renderer.clearMessage();
  renderer.draw(game, best);
  renderer.announce('Forging. 90 seconds. Type letters or click tiles, Enter to forge.');
}

function endRound() {
  playing = false;
  if (game.score > best) {
    best = game.score;
    saveBest(best);
  }
  renderer.draw(game, best);
  renderer.showEnd(game, best);
  renderer.announce(`Round over. ${game.score} points, ${game.wordsForged} words forged.`);
}

function typeLetter(letter) {
  if (!playing || game.over) return;
  // First unused tile holding that letter joins the word.
  const tile = game.tiles.find((t) => t.letter === letter && !game.used.includes(t.id));
  if (!tile) {
    renderer.showMessage(`No free ${letter} on the rack.`, 'bad');
    return;
  }
  useTile(game, tile.id);
  renderer.clearMessage();
  renderer.draw(game, best);
}

function forge() {
  if (!playing || game.over) return;
  const result = forgeWord(game);
  if (!result.ok) {
    renderer.showMessage(result.reason, 'bad');
    renderer.announce(result.reason);
    return;
  }
  let message = `Forged ${result.word} — +${result.points} points!`;
  if (result.burned.length > 0) {
    message += ` ${result.burned.join(', ')} burned out and was replaced.`;
  }
  renderer.showMessage(message, 'good');
  renderer.announce(message);
  renderer.draw(game, best);
}

function runShot(name) {
  const scene = stageShot(name, seed);
  game = scene.game;
  best = scene.best;
  if (scene.screen === 'title') renderer.showTitle();
  else if (scene.screen === 'end') renderer.showEnd(game, best);
  else renderer.hideTitle();
  renderer.draw(game, best);
  if (scene.message) renderer.showMessage(scene.message.text, scene.message.kind);
  window.__shotReady = true;
}

function runGame() {
  renderer.onTileClick = (tileId) => {
    if (!playing || game.over) return;
    if (useTile(game, tileId)) {
      renderer.clearMessage();
      renderer.draw(game, best);
    }
  };

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      typeLetter(event.key.toUpperCase());
      event.preventDefault();
    } else if (event.key === 'Enter') {
      if (!playing && !game.over) startRound();
      else forge();
      event.preventDefault();
    } else if (event.key === 'Backspace') {
      if (playing) {
        undoTile(game);
        renderer.draw(game, best);
      }
      event.preventDefault();
    } else if (event.key === 'Escape') {
      if (playing) {
        clearWord(game);
        renderer.clearMessage();
        renderer.draw(game, best);
      }
    }
  });

  document.getElementById('btn-start').addEventListener('click', startRound);
  document.getElementById('btn-again').addEventListener('click', startRound);
  document.getElementById('btn-new').addEventListener('click', startRound);
  document.getElementById('btn-howto').addEventListener('click', () => {
    renderer.showTitle();
    playing = false;
  });

  // Leaving the tab pauses the clock rather than letting the round burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) lastTick = performance.now();
  });

  renderer.showTitle();
  renderer.draw(game, best);
  renderer.announce('Ember Words. Press Enter or Start forging to play.');

  function frame(now) {
    requestAnimationFrame(frame);
    if (!playing || game.over) {
      lastTick = now;
      return;
    }
    const elapsed = Math.min((now - lastTick) / 1000, 0.25);
    lastTick = now;
    if (tick(game, elapsed)) {
      endRound();
      return;
    }
    renderer.draw(game, best);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Keep the round length visible to the renderer without importing the engine twice.
export { ROUND_SECONDS };
