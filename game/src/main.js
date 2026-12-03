// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the dealt words. ?shot=start|play|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
//
// window.__peel is a small read-only snapshot for testing: the screen, the word, the score, the
// hearts, the clock and the level, as the game itself holds them.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_PAUSE, ACTION_UNDO, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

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

window.__peel = {
  snapshot() {
    const s = world.state;
    return {
      screen: currentScreen,
      word: s.word,
      score: s.score,
      hearts: s.hearts,
      streak: s.streak,
      timeLeft: Math.ceil(s.timeLeft),
      level: s.level,
      wordsDone: s.wordsDone,
      over: s.over,
      frozen: s.frozen,
      golden: s.golden,
      message: s.message,
    };
  },
};

let currentScreen = SCREEN_TITLE;

function runShot(name) {
  const scene = stageShot(name, world);
  currentScreen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, -1, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let cursor = 0;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each peel.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    cursor = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Word ${world.state.word}. Peel one letter to make a real word.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function clampCursor() {
    cursor = Math.max(0, Math.min(world.state.word.length - 1, cursor));
  }

  function peelAt(index) {
    if (screen !== SCREEN_PLAY) return;
    const before = world.state.word;
    const events = world.peel(index);
    if (events & EVENT_OVER) endGame();
    else if (world.state.word !== before) {
      clampCursor();
      announce(`Peeled to ${world.state.word}.`);
    } else if (world.state.message) {
      announce(world.state.message);
    }
  }

  function handleInput() {
    const actions = input.takeActions();
    const cursorMove = input.takeCursor();
    if (cursorMove !== 0 && screen === SCREEN_PLAY) {
      cursor += cursorMove;
      clampCursor();
    }
    for (const index of input.takePeelKeys()) {
      if (screen === SCREEN_PLAY) peelAt(index);
    }
    if (actions & ACTION_HINT && screen === SCREEN_PLAY) world.hint();
    if (actions & ACTION_UNDO && screen === SCREEN_PLAY) world.undo();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        peelAt(cursor);
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    for (const click of input.takeClicks()) {
      const field = renderer.toField(click.x, click.y);
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        const button = renderer.buttonAt(field.x, field.y);
        if (button === 'hint') world.hint();
        else if (button === 'undo') world.undo();
        else {
          const tile = renderer.tileAt(world.state.word, field.x, field.y);
          if (tile >= 0) peelAt(tile);
        }
      }
    }
    currentScreen = screen;
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    if (events & EVENT_OVER) endGame();
    else if (world.state.message) announce(world.state.message);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleInput();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, cursor, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Word Peel. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
