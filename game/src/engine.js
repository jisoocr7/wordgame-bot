// Ember Words — the game engine: state, rules, heat and scoring.
//
// Pure logic, no DOM here. The engine owns one game object:
//   rack: 8 tiles, each { letter, heat } — heat 0 cold, 1 warm, 2 red-hot
//   current: rack indices picked for the word being built, in order
//   score, words: [{ word, points }], timeLeft (seconds), phase,
//   message: the last feedback line, and messageKind: 'info' | 'good' | 'bad'
//
// The twist — hot letters: a forged letter heats up one step. A warm letter
// scores double, a red-hot letter triple. Letters left alone cool down one
// step after every forge. A red-hot letter forged once more burns out and
// is replaced by a fresh cold letter drawn from the bag.

const ROUND_SECONDS = 90;
const RACK_SIZE = 8;
const MIN_WORD = 3;
const LONG_WORD_BONUS = 5; // for words of 6 letters or more
const LONG_WORD_MIN = 6;

// A tiny deterministic RNG so screenshot scenes (seed=1) are reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A flat bag of letters built from LETTER_BAG counts, shuffled by the rng.
function buildBag(rng) {
  const { LETTER_BAG } = window.EmberWordsData;
  const bag = [];
  for (const [letter, count] of Object.entries(LETTER_BAG)) {
    for (let i = 0; i < count; i++) bag.push(letter);
  }
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return bag;
}

function createGame(seed) {
  const rng = mulberry32(seed === undefined ? (Date.now() % 100000) : seed);
  const game = {
    seed: seed === undefined ? 0 : seed,
    rng,
    bag: [],
    rack: [],
    current: [],
    score: 0,
    words: [],
    timeLeft: ROUND_SECONDS,
    phase: 'howto', // 'howto' | 'playing' | 'over'
    message: 'Light the forge when you are ready.',
    messageKind: 'info',
    bestWord: null, // { word, points }
    burned: 0, // letters burned out so far
  };
  game.bag = buildBag(rng);
  for (let i = 0; i < RACK_SIZE; i++) game.rack.push({ letter: drawLetter(game), heat: 0 });
  return game;
}

function drawLetter(game) {
  if (game.bag.length === 0) game.bag = buildBag(game.rng);
  return game.bag.pop();
}

// The multiplier a tile scores at right now: cold x1, warm x2, red-hot x3.
function heatMultiplier(heat) {
  return heat === 2 ? 3 : heat === 1 ? 2 : 1;
}

function heatName(heat) {
  return heat === 2 ? 'red-hot' : heat === 1 ? 'warm' : 'cold';
}

function rankFor(score) {
  const { RANKS } = window.EmberWordsData;
  let rank = RANKS[0];
  for (const r of RANKS) if (score >= r.min) rank = r;
  return rank;
}

function nextRank(score) {
  const { RANKS } = window.EmberWordsData;
  for (const r of RANKS) if (score < r.min) return r;
  return null;
}

// The word the player is building, from the picked rack indices.
function currentWord(game) {
  return game.current.map((i) => game.rack[i].letter).join('');
}

// Pick a rack tile into the current word. Returns false when the tile is
// already picked or the game is not in play.
function pickTile(game, index) {
  if (game.phase !== 'playing') return false;
  if (index < 0 || index >= game.rack.length) return false;
  if (game.current.includes(index)) return false;
  game.current.push(index);
  return true;
}

// Pick the first unpicked tile carrying this letter (keyboard play).
function pickLetter(game, letter) {
  for (let i = 0; i < game.rack.length; i++) {
    if (game.rack[i].letter === letter && !game.current.includes(i)) {
      return pickTile(game, i);
    }
  }
  return false;
}

// Un-pick the last picked tile.
function unpickLast(game) {
  game.current.pop();
}

// Clear the word being built.
function clearCurrent(game) {
  game.current = [];
}

// Score a word from the tiles it uses, before any heat changes.
function scoreWord(game, indices) {
  const { LETTER_VALUES } = window.EmberWordsData;
  let points = 0;
  for (const i of indices) {
    const tile = game.rack[i];
    points += LETTER_VALUES[tile.letter] * heatMultiplier(tile.heat);
  }
  if (indices.length >= LONG_WORD_MIN) points += LONG_WORD_BONUS;
  return points;
}

// Forge the current word. Returns { ok, points, word, burnedOut } and
// updates the game: score, heat, cooling, burn-outs, feedback message.
function forgeWord(game) {
  const { WORD_SET } = window.EmberWordsData;
  const word = currentWord(game);
  if (game.phase !== 'playing') return { ok: false, points: 0, word, burnedOut: [] };
  if (word.length < MIN_WORD) {
    game.message = `"${word || '…'}" is too short — forge words of ${MIN_WORD} letters or more.`;
    game.messageKind = 'bad';
    return { ok: false, points: 0, word, burnedOut: [] };
  }
  if (!WORD_SET.has(word.toLowerCase())) {
    game.message = `"${word}" is not in the wordbook — try another forge.`;
    game.messageKind = 'bad';
    return { ok: false, points: 0, word, burnedOut: [] };
  }

  const used = game.current.slice();
  const points = scoreWord(game, used);
  const burnedOut = [];

  // Heat the forged letters; a red-hot one burns out and is replaced.
  for (const i of used) {
    const tile = game.rack[i];
    if (tile.heat === 2) {
      tile.letter = drawLetter(game);
      tile.heat = 0;
      burnedOut.push(tile.letter);
      game.burned += 1;
    } else {
      tile.heat += 1;
    }
  }
  // Letters left alone cool down one step.
  for (let i = 0; i < game.rack.length; i++) {
    if (!used.includes(i) && game.rack[i].heat > 0) game.rack[i].heat -= 1;
  }

  game.score += points;
  game.words.push({ word, points });
  if (game.bestWord === null || points > game.bestWord.points) {
    game.bestWord = { word, points };
  }
  game.current = [];
  const hotBits = used.map((i) => `${game.rack[i].letter} ${heatName(game.rack[i].heat)}`).join(', ');
  game.message = `Forged ${word} for ${points} points! ${hotBits}.`;
  if (burnedOut.length > 0) {
    game.message += ` ${burnedOut.length === 1 ? 'A letter' : `${burnedOut.length} letters`} burned out and were replaced.`;
  }
  game.messageKind = 'good';
  return { ok: true, points, word, burnedOut };
}

// One second of the clock. Returns true when the round just ended.
function tick(game) {
  if (game.phase !== 'playing') return false;
  game.timeLeft -= 1;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.phase = 'over';
    game.current = [];
    return true;
  }
  return false;
}

function startGame(game) {
  game.phase = 'playing';
  game.message = 'Forge a word — type letters or click tiles, Enter to forge.';
  game.messageKind = 'info';
}

window.EmberWords = {
  ROUND_SECONDS,
  RACK_SIZE,
  MIN_WORD,
  createGame,
  drawLetter,
  heatMultiplier,
  heatName,
  rankFor,
  nextRank,
  currentWord,
  pickTile,
  pickLetter,
  unpickLast,
  clearCurrent,
  scoreWord,
  forgeWord,
  tick,
  startGame,
};
