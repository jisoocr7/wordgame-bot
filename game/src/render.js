// Ember Words — paints the game state onto the page. One function per piece of the
// screen, so the screenshots read at a glance: the rack with its heat, the word being
// built, the forged-word log, the clock and the rank target.
import { currentWord, currentWorth, nextRank, rankFor } from './engine.js';

const HEAT_MARKS = ['○○', '●○', '●●'];

export function createRenderer() {
  const scoreEl = document.getElementById('score');
  const wordsEl = document.getElementById('words');
  const bestEl = document.getElementById('best');
  const timerFill = document.getElementById('timerfill');
  const timerText = document.getElementById('timertext');
  const targetEl = document.getElementById('target');
  const rackEl = document.getElementById('rack');
  const currentWordEl = document.getElementById('currentword');
  const currentWorthEl = document.getElementById('currentworth');
  const messageEl = document.getElementById('message');
  const logList = document.getElementById('loglist');
  const bestWordBody = document.getElementById('bestwordbody');
  const titleScreen = document.getElementById('title-screen');
  const endScreen = document.getElementById('end-screen');
  const statusEl = document.getElementById('status');

  let onTileClick = null;
  let lastRackSignature = '';
  let lastLogSignature = '';
  let lastBestSignature = '';

  rackEl.addEventListener('click', (event) => {
    const tile = event.target.closest('.tile');
    if (tile && onTileClick) onTileClick(Number(tile.dataset.tileId));
  });

  function drawRack(game) {
    const signature = game.tiles.map((t) => `${t.id}:${t.letter}:${t.heat}:${game.used.includes(t.id) ? 1 : 0}`).join('|');
    if (signature === lastRackSignature) return;
    lastRackSignature = signature;
    rackEl.innerHTML = '';
    for (const tile of game.tiles) {
      const el = document.createElement('div');
      el.className = `tile heat${tile.heat}${game.used.includes(tile.id) ? ' used' : ''}`;
      el.dataset.tileId = String(tile.id);
      const letter = document.createElement('div');
      letter.className = 'letter';
      letter.textContent = tile.letter;
      const value = document.createElement('div');
      value.className = 'value';
      value.textContent = String(tile.value);
      const heat = document.createElement('div');
      heat.className = 'heat';
      heat.textContent = HEAT_MARKS[tile.heat];
      heat.title = tile.heat === 0 ? 'cold — scores face value'
        : tile.heat === 1 ? 'warm — scores double'
        : 'red-hot — scores triple, burns out if forged again';
      el.append(letter, value, heat);
      rackEl.appendChild(el);
    }
  }

  function drawCurrent(game) {
    const word = currentWord(game);
    currentWordEl.textContent = word;
    const worth = currentWorth(game);
    if (word.length === 0) {
      currentWorthEl.textContent = '';
    } else if (worth > 0) {
      currentWorthEl.textContent = `worth ${worth} points — press Enter to forge`;
    } else {
      currentWorthEl.textContent = 'keep building…';
    }
  }

  function drawLog(game) {
    const signature = game.log.map((e) => (e.burn ? `burn:${e.burn}` : `${e.word}:${e.points}`)).join('|');
    if (signature === lastLogSignature) return;
    lastLogSignature = signature;
    logList.innerHTML = '';
    if (game.log.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No words yet — forge your first one.';
      logList.appendChild(li);
      return;
    }
    for (const entry of game.log) {
      const li = document.createElement('li');
      if (entry.burn) {
        li.className = 'burn';
        li.textContent = `🔥 ${entry.burn} burned out — a fresh letter takes its place`;
      } else {
        const w = document.createElement('span');
        w.textContent = entry.word;
        const p = document.createElement('span');
        p.className = 'pts';
        p.textContent = `+${entry.points}`;
        li.append(w, p);
      }
      logList.appendChild(li);
    }
  }

  function drawBest(game) {
    const signature = game.bestWord ? `${game.bestWord.word}:${game.bestWord.points}` : 'none';
    if (signature === lastBestSignature) return;
    lastBestSignature = signature;
    bestWordBody.innerHTML = '';
    if (game.bestWord === null) {
      const div = document.createElement('div');
      div.className = 'none';
      div.textContent = 'Nothing forged yet.';
      bestWordBody.appendChild(div);
      return;
    }
    const word = document.createElement('div');
    word.className = 'bw';
    word.textContent = game.bestWord.word;
    const points = document.createElement('div');
    points.className = 'bp';
    points.textContent = `+${game.bestWord.points} points`;
    bestWordBody.append(word, points);
  }

  /** Paint the whole play screen from the game state. */
  function draw(game, best) {
    scoreEl.textContent = String(game.score);
    wordsEl.textContent = String(game.wordsForged);
    bestEl.textContent = String(best);
    const fraction = Math.max(0, game.remaining / 90);
    timerFill.style.width = `${fraction * 100}%`;
    const seconds = Math.ceil(game.remaining);
    timerText.textContent = game.over
      ? 'Time up — the forge has cooled.'
      : `${seconds} second${seconds === 1 ? '' : 's'} left — forge as many words as you can.`;
    const next = nextRank(game.score);
    if (!next) {
      targetEl.textContent = 'Top rank reached — Legend!';
    } else if (next.at === 200) {
      targetEl.innerHTML = 'Next rank: <b>Legend at 200</b>';
    } else if (next.at === 120) {
      targetEl.innerHTML = 'Next rank: <b>Master Smith at 120</b> · Legend at 200';
    } else {
      targetEl.innerHTML = 'Next rank: <b>Smith at 60</b> · Master Smith at 120 · Legend at 200';
    }
    drawRack(game);
    drawCurrent(game);
    drawLog(game);
    drawBest(game);
  }

  /** Show a one-line message under the word (good / bad / info). */
  function showMessage(text, kind) {
    messageEl.textContent = text;
    messageEl.className = kind;
    if (kind === 'bad') {
      messageEl.classList.add('shake');
      window.setTimeout(() => messageEl.classList.remove('shake'), 320);
    }
  }

  function clearMessage() {
    messageEl.textContent = '';
    messageEl.className = '';
  }

  function showTitle() {
    titleScreen.hidden = false;
    endScreen.hidden = true;
  }

  function hideTitle() {
    titleScreen.hidden = true;
  }

  function showEnd(game, best) {
    document.getElementById('finalscore').textContent = String(game.score);
    document.getElementById('finalrank').textContent = rankFor(game.score);
    document.getElementById('finalwords').textContent = String(game.wordsForged);
    document.getElementById('finalbest').textContent = game.bestWord ? game.bestWord.word : '—';
    document.getElementById('finalbestscore').textContent = game.bestWord ? `+${game.bestWord.points}` : '0';
    const note = document.getElementById('finalnote');
    if (game.score > 0 && game.score >= best) {
      note.textContent = 'A new best score — the forge remembers it.';
    } else if (game.bestWord) {
      note.textContent = `Best score so far is ${best}. Beat it next round.`;
    } else {
      note.textContent = 'No words forged — the rack is still warm. Try again.';
    }
    endScreen.hidden = false;
    titleScreen.hidden = true;
  }

  function hideEnd() {
    endScreen.hidden = true;
  }

  function announce(text) {
    statusEl.textContent = text;
  }

  return {
    draw, showMessage, clearMessage, showTitle, hideTitle, showEnd, hideEnd, announce,
    set onTileClick(fn) { onTileClick = fn; },
  };
}
