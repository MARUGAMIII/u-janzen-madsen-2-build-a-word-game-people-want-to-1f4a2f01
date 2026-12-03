// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Hearts for a whole game; losing the last one ends it. */
export const HEARTS = 3;

/** Seconds on the clock for each word; the clock refills on every new word. */
export const WORD_SECONDS = 60;

/** Points for a peel, plus this per step of the current streak. */
export const PEEL_POINTS = 10;
export const STREAK_POINTS = 2;

/** Bonus for peeling the golden letter. */
export const GOLDEN_POINTS = 25;

/** Points a hint costs, and points an undo costs. */
export const HINT_COST = 15;
export const UNDO_COST = 10;

/** Points for finishing a word, plus this per second left on the clock. */
export const WORD_POINTS = 50;
export const TIME_BONUS_PER_SECOND = 5;

/** Bonus for finishing a word with no mistake since the last word. */
export const PERFECT_WORD_POINTS = 100;

/** Word length by level (word number): short words first, longer ones as you survive. */
export function wordLengthForLevel(level) {
  if (level <= 2) return 5;
  if (level <= 4) return 6;
  if (level <= 6) return 7;
  return 8;
}

export const PALETTE = {
  backdrop: '#171310',
  paper: '#f6ead8',
  paperEdge: '#e3d3b8',
  ink: '#26201a',
  muted: '#7a6a58',
  accent: '#e86a2c',
  green: '#2e9e5b',
  greenSoft: '#cdeeda',
  red: '#d64545',
  redSoft: '#f6d2d2',
  gold: '#f2b705',
  goldSoft: '#fdf0c0',
  ice: '#7ec8e3',
  iceDeep: '#2f7ea6',
  panel: '#fffaf0',
  panelEdge: '#d9c8a9',
  barBack: '#e0d2ba',
  barFill: '#e86a2c',
  barLow: '#d64545',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'word-peel.best';
