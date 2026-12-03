// The screenshot scenes behind ?shot=start|play|end. Each one stages a real game state — the
// title screen with its rules, a round in progress with a frozen letter, a golden letter and a
// hint glowing, and the end of a game — and the renderer paints it as-is, so the frame is what
// a short game really looks like and the same seed always gives the same frame.
import { HEARTS, WORD_SECONDS } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

export function stageShot(name, world) {
  if (name === 'play') {
    // Mid-round: the word PLANET, just peeled down from PLANETS, with a frozen L, a golden E
    // (peeling it lands on PLANT), a hint glowing on the T (peeling it lands on PLANE), three
    // hearts, a streak of three, and 41 seconds left on the clock.
    world.stageForShot({
      word: 'PLANET',
      score: 120,
      streak: 3,
      hearts: 3,
      timeLeft: 41,
      level: 3,
      wordsDone: 2,
      frozen: 1,
      golden: 4,
      hintIndex: 5,
      message: '+12 — “PLANET”',
      messageKind: 'good',
    });
    return { screen: SCREEN_PLAY, best: 120 };
  }
  if (name === 'end') {
    // Out of hearts on the word STRING, six words peeled, best streak seven.
    world.stageForShot({
      word: 'STRING',
      score: 480,
      streak: 0,
      hearts: 0,
      timeLeft: 12,
      level: 5,
      wordsDone: 6,
      frozen: 2,
      golden: 0,
      message: 'Out of hearts!',
      messageKind: 'bad',
      over: true,
    });
    // The game-over panel reads the best streak from the state; stage it directly.
    world.state.bestStreak = 7;
    return { screen: SCREEN_OVER, best: 480 };
  }
  world.reset();
  return { screen: SCREEN_TITLE, best: 0 };
}
