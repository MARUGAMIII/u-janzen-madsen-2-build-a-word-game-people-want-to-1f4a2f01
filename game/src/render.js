// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Flat
// colours, canvas text for the HUD and the panels, and big letter tiles for the word itself.
// Tile and button geometry live here too, so clicks map onto exactly what is drawn.
import { FIELD, FONT, HEARTS, PALETTE, WORD_SECONDS } from './config.js';
import { finishablePeels } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_Y = 268;
const TILE_GAP = 12;
const TILE_MAX = 96;
const ROW_WIDTH = 920;
const BUTTON_Y = 636;
const BUTTON_HEIGHT = 44;

/** A rating title for a final score, shown on the game-over panel. */
export function ratingFor(score) {
  if (score >= 800) return 'Peel Legend';
  if (score >= 500) return 'Word Wizard';
  if (score >= 250) return 'Peel Pro';
  if (score >= 100) return 'Word Whiddler';
  return 'Letter Sprout';
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const levelLabel = cachedLabel('Level ');
  const wordsLabel = cachedLabel('Words ');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    if (!fonts.has(size + (weight || ''))) {
      fonts.set(size + (weight || ''), `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    }
    context.font = fonts.get(size + (weight || ''));
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawHeart(x, y, size, fill) {
    const s = size / 16;
    context.fillStyle = fill;
    context.beginPath();
    context.moveTo(x, y + 5 * s);
    context.bezierCurveTo(x, y, x - 5 * s, y - 5 * s, x - 8 * s, y - 2 * s);
    context.bezierCurveTo(x - 11 * s, y + 1 * s, x - 8 * s, y + 6 * s, x, y + 12 * s);
    context.bezierCurveTo(x + 8 * s, y + 6 * s, x + 11 * s, y + 1 * s, x + 8 * s, y - 2 * s);
    context.bezierCurveTo(x + 5 * s, y - 5 * s, x, y, x, y + 5 * s);
    context.closePath();
    context.fill();
  }

  /** The tiles for `word`: size, x of the first tile, and each tile's rect. */
  function tileLayout(word) {
    const size = Math.min(TILE_MAX, Math.floor((ROW_WIDTH - (word.length - 1) * TILE_GAP) / word.length));
    const total = word.length * size + (word.length - 1) * TILE_GAP;
    const x0 = (FIELD.width - total) / 2;
    return { size, x0, y: TILE_Y };
  }

  /** Which tile, if any, holds field point (x, y). */
  function tileAt(word, x, y) {
    const layout = tileLayout(word);
    if (y < layout.y || y > layout.y + layout.size) return -1;
    for (let index = 0; index < word.length; index += 1) {
      const tx = layout.x0 + index * (layout.size + TILE_GAP);
      if (x >= tx && x <= tx + layout.size) return index;
    }
    return -1;
  }

  function buttonRects() {
    return [
      { id: 'hint', x: FIELD.width / 2 - 210, y: BUTTON_Y, w: 200, h: BUTTON_HEIGHT, label: 'Hint  −15' },
      { id: 'undo', x: FIELD.width / 2 + 10, y: BUTTON_Y, w: 200, h: BUTTON_HEIGHT, label: 'Undo  −10' },
    ];
  }

  /** Which button, if any, holds field point (x, y). */
  function buttonAt(x, y) {
    for (const button of buttonRects()) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) return button.id;
    }
    return null;
  }

  /** CSS pixels on the canvas to field coordinates. */
  function toField(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (clientX * ratio - view.x) / view.scale,
      y: (clientY * ratio - view.y) / view.scale,
    };
  }

  function drawTiles(state, cursor, time) {
    const word = state.word;
    const layout = tileLayout(word);
    context.textBaseline = 'middle';
    for (let index = 0; index < word.length; index += 1) {
      const x = layout.x0 + index * (layout.size + TILE_GAP);
      const y = layout.y;
      const size = layout.size;
      const frozen = index === state.frozen;
      const golden = index === state.golden;
      const hinted = index === state.hintIndex;
      let fill = PALETTE.paper;
      let edge = PALETTE.paperEdge;
      let letterColor = PALETTE.ink;
      if (frozen) {
        fill = PALETTE.ice;
        edge = PALETTE.iceDeep;
        letterColor = '#123a4d';
      } else if (golden) {
        fill = PALETTE.goldSoft;
        edge = PALETTE.gold;
      }
      roundRect(x, y, size, size, 12);
      context.fillStyle = fill;
      context.fill();
      context.lineWidth = cursor === index ? 5 : 3;
      context.strokeStyle = cursor === index ? PALETTE.accent : edge;
      context.stroke();
      if (hinted) {
        // A pulsing ring around the hinted letter.
        const pulse = 3 + Math.sin(time * 6) * 2;
        context.lineWidth = pulse;
        context.strokeStyle = PALETTE.green;
        roundRect(x - 5, y - 5, size + 10, size + 10, 16);
        context.stroke();
      }
      text(word[index], x + size / 2, y + size / 2 + 2, Math.floor(size * 0.58), letterColor, 'center', '700');
      if (frozen) text('❄', x + size - 14, y + 16, 20, PALETTE.iceDeep, 'center');
      if (golden) text('★', x + size - 14, y + 16, 20, '#b8860b', 'center');
    }
    context.textBaseline = 'alphabetic';
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 28, 20, 30, PALETTE.paper, 'left', '700');
    text(bestLabel(best), 28, 56, 18, PALETTE.muted, 'left');
    text(levelLabel(state.level), FIELD.width / 2, 20, 30, PALETTE.paper, 'center', '700');
    text(wordsLabel(state.wordsDone), FIELD.width / 2, 56, 18, PALETTE.muted, 'center');
    const heartSize = 26;
    const heartGap = 10;
    const total = HEARTS * heartSize + (HEARTS - 1) * heartGap;
    const firstX = FIELD.width - 28 - total;
    for (let heart = 0; heart < HEARTS; heart += 1) {
      drawHeart(
        firstX + heart * (heartSize + heartGap) + heartSize / 2,
        22,
        heartSize,
        heart < state.hearts ? PALETTE.red : '#4a3f35',
      );
    }
    text(state.streak > 1 ? `🔥 streak ×${state.streak}` : '', FIELD.width - 28, 56, 18, PALETTE.accent, 'right', '700');
    // The clock: a bar that drains with the word's time.
    const barX = 28;
    const barY = 92;
    const barW = FIELD.width - 56;
    const barH = 12;
    const fraction = Math.max(0, state.timeLeft / WORD_SECONDS);
    context.fillStyle = PALETTE.barBack;
    roundRect(barX, barY, barW, barH, 6);
    context.fill();
    context.fillStyle = fraction < 0.17 ? PALETTE.barLow : PALETTE.barFill;
    if (fraction > 0) {
      roundRect(barX, barY, barW * fraction, barH, 6);
      context.fill();
    }
    text(`${Math.ceil(state.timeLeft)}s`, FIELD.width - 28, barY + 30, 20, fraction < 0.17 ? PALETTE.barLow : PALETTE.muted, 'right', '700');
  }

  function drawMessage(state) {
    if (!state.message || state.messageTimeLeft <= 0) return;
    const alpha = Math.min(1, state.messageTimeLeft / 0.6);
    context.save();
    context.globalAlpha = alpha;
    const color = state.messageKind === 'good' ? PALETTE.green : state.messageKind === 'bad' ? PALETTE.red : PALETTE.muted;
    text(state.message, FIELD.width / 2, 470, 26, color, 'center', '600');
    context.restore();
  }

  function drawButtons(state) {
    context.textBaseline = 'middle';
    for (const button of buttonRects()) {
      const disabled = button.id === 'undo' ? state.history.length === 0 : false;
      roundRect(button.x, button.y, button.w, button.h, 10);
      context.fillStyle = disabled ? '#3a322b' : PALETTE.panel;
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = disabled ? '#54483c' : PALETTE.panelEdge;
      context.stroke();
      text(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, 20, disabled ? '#8a7a68' : PALETTE.ink, 'center', '600');
    }
    context.textBaseline = 'alphabetic';
  }

  function drawControlsLine() {
    text(
      'Click a letter, or press its number key 1–8 · ← → move, Enter peels · H hint · U undo · P pause',
      FIELD.width / 2,
      BUTTON_Y + BUTTON_HEIGHT + 34,
      18,
      PALETTE.muted,
      'center',
    );
  }

  function drawPanel(title, lines, prompt, accent) {
    const lineHeight = 32;
    const width = 780;
    const height = 150 + lines.length * lineHeight + 66;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 18);
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 52, accent || PALETTE.ink, 'center', '800');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 128 + index * lineHeight, 21, PALETTE.ink, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.accent, 'center', '700');
  }

  const TITLE_LINES = [
    'Peel one letter off the word — every peel must leave a real word',
    'that can still peel all the way down to A or I.',
    'A peel that makes a non-word, or a dead end, costs a heart.',
    '❄ A frozen letter cannot be peeled this turn.  ★ A golden letter pays +25.',
    'Hint (−15) lights a safe peel. Undo (−10) takes a peel back.',
    '60 seconds a word · 3 hearts · longer words as you survive.',
  ];
  const PAUSED_LINES = ['The clock is stopped. The word will wait for you.'];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, cursor, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // A paper sheet behind the play area, so the tiles read at a glance.
    context.fillStyle = '#241c15';
    roundRect(16, 110, FIELD.width - 32, 480, 20);
    context.fill();
    if (screen === SCREEN_TITLE) {
      const lines = [...TITLE_LINES, `Best score: ${best}`];
      drawPanel('WORD PEEL', lines, 'Press Space or click to start', PALETTE.accent);
      return;
    }
    drawHud(state, best);
    drawTiles(state, screen === SCREEN_PLAY ? cursor : -1, time);
    const ways = finishablePeels(state.word).length;
    text(
      state.word.length <= 1 ? 'One letter left — word done!' : `Ways down from here: ${ways}`,
      FIELD.width / 2,
      420,
      22,
      PALETTE.muted,
      'center',
    );
    drawMessage(state);
    drawButtons(state);
    drawControlsLine();
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        finalLabel(state.score),
        `Words peeled: ${state.wordsDone}   ·   Best streak: ${state.bestStreak}`,
        bestLabel(best),
        `Rank: ${ratingFor(state.score)}`,
      ];
      drawPanel('Game over', lines, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, tileAt, buttonAt, toField };
}
