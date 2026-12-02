// Ember Words — rendering: turns game state into DOM.
//
// Every render function here is a pure view of the engine's game object:
// renderAll(game) repaints the whole board (score, clock, rank, rack,
// current word, feedback, forged words, overlays) from one place, so the
// screenshot scenes and live play always show the same game.

function el(id) {
  return document.getElementById(id);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// The heat shown on a tile: its glow class, its multiplier badge and a
// one-line label, so the twist is readable at a glance.
function heatLabel(heat) {
  if (heat === 2) return { cls: 'hot', badge: '×3', text: 'red-hot — scores triple, forges once more and burns out' };
  if (heat === 1) return { cls: 'warm', badge: '×2', text: 'warm — scores double' };
  return { cls: 'cold', badge: '×1', text: 'cold — scores single' };
}

function renderHeatStatus(game) {
  const warm = game.rack.filter((t) => t.heat === 1).length;
  const hot = game.rack.filter((t) => t.heat === 2).length;
  const status = el('heat-status');
  if (hot > 0) {
    const letters = game.rack.filter((t) => t.heat === 2).map((t) => t.letter).join(', ');
    status.textContent = `🔥 ${hot} red-hot (${letters}) — forge ${hot === 1 ? 'it' : 'them'} now or ${hot === 1 ? 'it burns' : 'they burn'} out next forge! ${warm} warm on the rack.`;
    status.className = 'legend heat-danger';
  } else if (warm > 0) {
    status.textContent = `Rack heat: ${warm} warm (×2) · 0 red-hot — forge warm letters again to push them red-hot.`;
    status.className = 'legend';
  } else {
    status.textContent = 'Rack is cold — forge a word to heat its letters up.';
    status.className = 'legend';
  }
}

function renderScore(game) {
  el('score').textContent = String(game.score);
  const rank = window.EmberWords.rankFor(game.score);
  el('rank').textContent = rank.name;
  const next = window.EmberWords.nextRank(game.score);
  el('rank-next').textContent = next === null
    ? 'Top rank reached — you are a Legend!'
    : `${next.min - game.score} points to ${next.name}`;
}

function renderClock(game) {
  const clock = el('time');
  clock.textContent = formatTime(game.timeLeft);
  clock.classList.toggle('low', game.timeLeft <= 10 && game.phase === 'playing');
}

function renderRack(game) {
  const rack = el('rack');
  rack.innerHTML = '';
  game.rack.forEach((tile, i) => {
    const heat = heatLabel(tile.heat);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tile ${heat.cls}${game.current.includes(i) ? ' picked' : ''}`;
    btn.dataset.index = String(i);
    btn.setAttribute('aria-label', `${tile.letter}, ${heat.text}`);
    btn.title = heat.text;
    const letter = document.createElement('span');
    letter.className = 'tile-letter';
    letter.textContent = tile.letter;
    const badge = document.createElement('span');
    badge.className = 'tile-mult';
    badge.textContent = heat.badge;
    btn.appendChild(letter);
    btn.appendChild(badge);
    btn.addEventListener('click', () => {
      if (window.EmberWords.pickTile(game, i)) renderAll(game);
    });
    rack.appendChild(btn);
  });
}

function renderCurrent(game) {
  const current = el('current');
  current.innerHTML = '';
  if (game.current.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'current-hint';
    hint.textContent = 'Type letters or click tiles to build a word…';
    current.appendChild(hint);
    return;
  }
  game.current.forEach((rackIndex) => {
    const tile = game.rack[rackIndex];
    const heat = heatLabel(tile.heat);
    const chip = document.createElement('span');
    chip.className = `word-letter ${heat.cls}`;
    chip.textContent = tile.letter;
    const mult = document.createElement('span');
    mult.className = 'word-mult';
    mult.textContent = heat.badge;
    chip.appendChild(mult);
    current.appendChild(chip);
  });
  // A live preview of what this word would score right now.
  const preview = document.createElement('span');
  preview.className = 'word-preview';
  preview.textContent = `= ${window.EmberWords.scoreWord(game, game.current)} pts`;
  current.appendChild(preview);
}

function renderMessage(game) {
  const msg = el('message');
  msg.textContent = game.message;
  msg.className = `message ${game.messageKind}`;
}

function renderWords(game) {
  const list = el('wordlist');
  list.innerHTML = '';
  const recent = game.words.slice(-8).reverse();
  if (recent.length === 0) {
    const li = document.createElement('li');
    li.className = 'word-empty';
    li.textContent = 'No words forged yet — the forge is waiting.';
    list.appendChild(li);
    return;
  }
  for (const entry of recent) {
    const li = document.createElement('li');
    li.className = 'word-entry';
    const w = document.createElement('span');
    w.className = 'word-entry-word';
    w.textContent = entry.word;
    const p = document.createElement('span');
    p.className = 'word-entry-points';
    p.textContent = `+${entry.points}`;
    li.appendChild(w);
    li.appendChild(p);
    list.appendChild(li);
  }
  el('word-count').textContent = `${game.words.length} forged · ${game.burned} burned out`;
}

function renderOverlays(game) {
  el('howto').classList.toggle('hidden', game.phase !== 'howto');
  const over = el('gameover');
  over.classList.toggle('hidden', game.phase !== 'over');
  if (game.phase === 'over') {
    const rank = window.EmberWords.rankFor(game.score);
    el('final-score').textContent = String(game.score);
    el('final-rank').textContent = rank.name;
    el('final-rank-cell').textContent = rank.name;
    el('final-words').textContent = String(game.words.length);
    el('final-best').textContent = game.bestWord === null
      ? '—'
      : `${game.bestWord.word} (+${game.bestWord.points})`;
    el('final-burned').textContent = String(game.burned);
  }
}

function renderAll(game) {
  renderScore(game);
  renderClock(game);
  renderRack(game);
  renderHeatStatus(game);
  renderCurrent(game);
  renderMessage(game);
  renderWords(game);
  renderOverlays(game);
}

window.EmberWordsRender = { renderAll, formatTime, heatLabel };
