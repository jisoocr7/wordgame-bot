// Ember Words — the rules, kept free of the DOM so the game, its autopilot and its
// screenshot scenes all play the same game. A round lasts ROUND_SECONDS; the player forges
// words from an 8-tile rack. Every tile carries heat 0, 1 or 2: a forged letter scores its
// value times (heat + 1), then heats up one step; a letter left alone cools one step; a
// red-hot (heat 2) letter forged once more burns out and is swapped for a fresh cold tile.
import { BAG, DICTIONARY, LETTER_VALUES, isWord } from './words.js';

export const ROUND_SECONDS = 90;
export const RACK_SIZE = 8;
export const MIN_WORD = 3;
export const MAX_HEAT = 2;
export const TARGET_SMITH = 60;
export const TARGET_MASTER = 120;
export const TARGET_LEGEND = 200;

export const RANKS = [
  { at: 0, name: 'Apprentice' },
  { at: TARGET_SMITH, name: 'Smith' },
  { at: TARGET_MASTER, name: 'Master Smith' },
  { at: TARGET_LEGEND, name: 'Legend' },
];

/** A tiny deterministic random source (mulberry32) so a seed replays the same rack. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The shuffled draw bag: each letter as many times as its bag count. */
function shuffledBag(random) {
  const letters = [];
  for (const [letter, count] of Object.entries(BAG)) {
    for (let i = 0; i < count; i += 1) letters.push(letter);
  }
  for (let i = letters.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters;
}

/** One fresh letter from the bag. */
function drawLetter(random) {
  return shuffledBag(random)[0];
}

/** True when the rack can form at least one word from the wordbook. */
export function rackHasWord(tiles) {
  const counts = {};
  for (const tile of tiles) counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
  outer: for (const word of DICTIONARY) {
    const need = {};
    for (const letter of word) {
      need[letter] = (need[letter] ?? 0) + 1;
      if (need[letter] > (counts[letter] ?? 0)) continue outer;
    }
    return true;
  }
  return false;
}

/** A fresh rack that can always form a word (redraws a dead rack). */
function drawRack(random) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const bag = shuffledBag(random);
    const tiles = bag.slice(0, RACK_SIZE).map((letter, index) => ({
      id: index, letter, value: LETTER_VALUES[letter], heat: 0,
    }));
    if (rackHasWord(tiles)) return tiles;
  }
  // Fallback rack that always plays: it spells plenty of words.
  return ['A', 'E', 'T', 'R', 'S', 'O', 'N', 'L'].map((letter, index) => ({
    id: index, letter, value: LETTER_VALUES[letter], heat: 0,
  }));
}

export function rankFor(score) {
  let rank = RANKS[0];
  for (const entry of RANKS) if (score >= entry.at) rank = entry;
  return rank.name;
}

export function nextRank(score) {
  for (const entry of RANKS) if (score < entry.at) return entry;
  return null;
}

/** A fresh round: rack, score, clock, word log and best word, all empty but the rack. */
export function createGame(seed) {
  const random = createRandom(seed);
  return {
    random,
    tiles: drawRack(random),
    nextTileId: RACK_SIZE,
    used: [], // tile ids in the word being built, in order
    score: 0,
    wordsForged: 0,
    bestWord: null, // { word, points }
    log: [], // newest first: { word, points } or { burn: 'letter' }
    remaining: ROUND_SECONDS,
    over: false,
  };
}

/** The word the player is building, from the tiles used so far. */
export function currentWord(game) {
  return game.used.map((id) => game.tiles.find((t) => t.id === id).letter).join('');
}

/** Points the current word would score right now (0 when it is not a word yet). */
export function currentWorth(game) {
  const word = currentWord(game);
  if (!isWord(word)) return 0;
  return game.used.reduce((sum, id) => {
    const tile = game.tiles.find((t) => t.id === id);
    return sum + tile.value * (tile.heat + 1);
  }, 0);
}

/** Put a tile into the word being built; false when it is already used. */
export function useTile(game, tileId) {
  if (game.over || game.used.includes(tileId)) return false;
  game.used.push(tileId);
  return true;
}

/** Take the last tile back out of the word being built. */
export function undoTile(game) {
  game.used.pop();
}

/** Empty the word being built, leaving the rack untouched. */
export function clearWord(game) {
  game.used = [];
}

/**
 * Forge the word being built. Heat is decided from the heats before the forge, so a red-hot
 * letter forged once more burns out instead of heating past the top.
 * Returns { ok, points, burned, word } on success, or { ok: false, reason } when the word
 * cannot be forged (the word stays built).
 */
export function forgeWord(game) {
  const word = currentWord(game);
  if (word.length < MIN_WORD) return { ok: false, reason: 'Too short — forge 3 letters or more.' };
  if (!isWord(word)) return { ok: false, reason: `"${word}" is not in the wordbook.` };

  const points = currentWorth(game);
  const usedSet = new Set(game.used);
  const burned = [];
  for (const tile of game.tiles) {
    if (usedSet.has(tile.id)) {
      if (tile.heat >= MAX_HEAT) burned.push(tile);
      else tile.heat += 1;
    } else if (tile.heat > 0) {
      tile.heat -= 1;
    }
  }
  for (const tile of burned) {
    tile.letter = drawLetter(game.random);
    tile.value = LETTER_VALUES[tile.letter];
    tile.heat = 0;
  }
  // A fresh rack must always be playable: re-roll the new letters until the rack
  // can form at least one word again.
  if (burned.length > 0 && !rackHasWord(game.tiles)) {
    const rescueOrder = ['E', 'A', 'T', 'O', 'I', 'N', 'S', 'H', 'R', 'D', 'L', 'U',
      'C', 'M', 'W', 'F', 'G', 'Y', 'P', 'B', 'V', 'K', 'J', 'X', 'Q', 'Z'];
    outer: for (const tile of burned) {
      for (const letter of rescueOrder) {
        tile.letter = letter;
        tile.value = LETTER_VALUES[letter];
        if (rackHasWord(game.tiles)) break outer;
      }
    }
  }
  game.score += points;
  game.wordsForged += 1;
  if (game.bestWord === null || points > game.bestWord.points) {
    game.bestWord = { word, points };
  }
  game.log.unshift({ word, points });
  if (game.log.length > 7) game.log.length = 7;
  for (const tile of burned) {
    game.log.unshift({ burn: tile.letter });
    if (game.log.length > 7) game.log.length = 7;
  }
  game.used = [];
  return { ok: true, points, burned: burned.map((t) => t.letter), word };
}

/** Advance the clock; true when the round just ended. */
export function tick(game, seconds) {
  if (game.over) return false;
  game.remaining = Math.max(0, game.remaining - seconds);
  if (game.remaining <= 0) {
    game.over = true;
    game.used = [];
    return true;
  }
  return false;
}

/** Every wordbook word the rack can form, best scoring first. */
export function findWords(game) {
  const counts = {};
  for (const tile of game.tiles) counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
  const found = [];
  for (const word of DICTIONARY) {
    const need = {};
    let ok = true;
    for (const letter of word) {
      need[letter] = (need[letter] ?? 0) + 1;
      if (need[letter] > (counts[letter] ?? 0)) { ok = false; break; }
    }
    if (!ok) continue;
    // Score it with the rack's current heats, taking the hottest tile of each letter first.
    const heats = {};
    for (const tile of game.tiles) {
      heats[tile.letter] = heats[tile.letter] ?? [];
      heats[tile.letter].push(tile.heat);
    }
    for (const letter of Object.keys(heats)) heats[letter].sort((a, b) => b - a);
    const taken = {};
    let points = 0;
    for (const letter of word) {
      const heat = heats[letter][taken[letter] ?? 0];
      taken[letter] = (taken[letter] ?? 0) + 1;
      points += LETTER_VALUES[letter] * (heat + 1);
    }
    found.push({ word, points });
  }
  found.sort((a, b) => b.points - a.points || b.word.length - a.word.length);
  return found;
}
