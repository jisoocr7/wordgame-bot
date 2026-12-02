// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh game: an autopilot forges the best word it can find, a few seconds
// at a time, so the frame is what a real round looks like and the same seed always gives
// the same frame.
import { ROUND_SECONDS, createGame, findWords, forgeWord, tick, useTile } from './engine.js';

/** Forge one word through the real rules: pick the best word it can find, skipping words
 * it just forged so the round shows some variety, use its tiles, forge it. */
function forgeBest(game, recent) {
  const options = findWords(game).filter((o) => !recent.includes(o.word));
  const pick = options.length > 0 ? options[0] : findWords(game)[0];
  if (!pick) return false;
  const word = pick.word;
  const counts = {};
  for (const letter of word) {
    const tile = game.tiles.find((t) => t.letter === letter && !game.used.includes(t.id));
    if (!tile) return false;
    counts[tile.id] = true;
    useTile(game, tile.id);
  }
  return forgeWord(game).ok;
}

/**
 * Stage the named scene and return the game to draw, which screen to show over it,
 * the best score to show and an optional message line.
 * - start: the title screen over a fresh rack.
 * - play: about 35 seconds in, five words forged, one word half-built.
 * - end: the whole 90 seconds played out, the round-over card on top.
 */
export function stageShot(name, seed) {
  const game = createGame(seed);
  if (name !== 'play' && name !== 'end') {
    return { game, screen: 'title', best: 0, message: null };
  }
  const playSeconds = name === 'end' ? ROUND_SECONDS : 35;
  let forged = 0;
  let elapsed = 0;
  const recent = [];
  while (elapsed < playSeconds && !game.over) {
    if (forgeBest(game, recent)) {
      forged += 1;
      recent.push(game.log[0].word);
      if (recent.length > 2) recent.shift();
    } else break;
    tick(game, name === 'end' ? 7 : 6);
    elapsed += name === 'end' ? 7 : 6;
  }
  // Only the end scene plays the clock out; the play scene stops mid-round.
  if (name === 'end') {
    while (!game.over) tick(game, 1);
    return { game, screen: 'end', best: game.score, message: null };
  }
  // Leave one word half-built on the rack so the play shot shows a word in progress.
  const options = findWords(game);
  if (options.length > 0) {
    const word = options[0].word;
    for (let i = 0; i < Math.min(3, word.length); i += 1) {
      const tile = game.tiles.find((t) => t.letter === word[i] && !game.used.includes(t.id));
      if (tile) useTile(game, tile.id);
    }
  }
  return {
    game,
    screen: 'play',
    best: game.score,
    message: { text: `Forged ${game.wordsForged} words — keep the heat coming!`, kind: 'good' },
  };
}
