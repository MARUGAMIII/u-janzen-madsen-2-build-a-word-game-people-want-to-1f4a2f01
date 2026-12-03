// The game's rules and state, with no drawing and no browser in it: one word on the table, peeled
// one letter at a time down to A or I. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about screens or sound.
//
// The twist: every peel must land on a real word that still has a way down to one letter. A peel
// that makes a non-word, or a real word with no way down (a dead end), costs a heart. One letter
// is frozen each turn and cannot be peeled; one letter is golden and pays a bonus. Hints and undo
// cost points, so a careful player beats a careless one.
import {
  GOLDEN_POINTS,
  HEARTS,
  HINT_COST,
  PEEL_POINTS,
  PERFECT_WORD_POINTS,
  STREAK_POINTS,
  TIME_BONUS_PER_SECOND,
  UNDO_COST,
  WORD_POINTS,
  WORD_SECONDS,
  wordLengthForLevel,
} from './config.js';
import { canFinish, finishablePeels, isWord, startWordsOf } from './words.js';

export const EVENT_PEEL_OK = 1;
export const EVENT_PEEL_BAD = 2;
export const EVENT_WORD_DONE = 4;
export const EVENT_HEART_LOST = 8;
export const EVENT_OVER = 16;

function peelAt(word, index) {
  return word.slice(0, index) + word.slice(index + 1);
}

export function createWorld(random) {
  const startsByLength = new Map();
  function starts(length) {
    if (!startsByLength.has(length)) startsByLength.set(length, startWordsOf(length));
    return startsByLength.get(length);
  }

  const state = {
    word: '',
    level: 1,
    score: 0,
    streak: 0,
    bestStreak: 0,
    hearts: HEARTS,
    timeLeft: WORD_SECONDS,
    wordsDone: 0,
    mistakesThisWord: 0,
    frozen: -1,
    golden: -1,
    hintIndex: -1,
    hintTimeLeft: 0,
    message: '',
    messageKind: 'info',
    messageTimeLeft: 0,
    lastPeeled: -1,
    lastPeeledLetter: '',
    over: false,
    history: [],
    usedStarts: new Set(),
  };

  function say(text, kind) {
    state.message = text;
    state.messageKind = kind;
    state.messageTimeLeft = 2.6;
  }

  /** Pick the frozen letter: never the only way down. Prefer a letter whose removal is not a
   * good peel, so a good peel is always open; fall back to any letter when all are good. */
  function pickFrozen() {
    const good = new Set(finishablePeels(state.word).map((p) => {
      for (let index = 0; index < state.word.length; index += 1) {
        if (peelAt(state.word, index) === p) return index;
      }
      return -1;
    }));
    const bad = [];
    for (let index = 0; index < state.word.length; index += 1) {
      if (!good.has(index)) bad.push(index);
    }
    const pool = bad.length > 0 ? bad : [...Array(state.word.length).keys()];
    return pool[Math.floor(random() * pool.length)];
  }

  /** Pick the golden letter: any letter but the frozen one, when there is a choice. */
  function pickGolden() {
    const pool = [];
    for (let index = 0; index < state.word.length; index += 1) {
      if (index !== state.frozen) pool.push(index);
    }
    if (pool.length === 0) return state.frozen;
    return pool[Math.floor(random() * pool.length)];
  }

  function dealWord() {
    const length = wordLengthForLevel(state.level);
    const pool = starts(length).filter((w) => !state.usedStarts.has(w));
    const list = pool.length > 0 ? pool : starts(length);
    const word = list[Math.floor(random() * list.length)];
    state.usedStarts.add(word);
    state.word = word;
    state.timeLeft = WORD_SECONDS;
    state.mistakesThisWord = 0;
    state.history = [];
    state.hintIndex = -1;
    state.hintTimeLeft = 0;
    state.frozen = pickFrozen();
    state.golden = pickGolden();
  }

  function reset() {
    state.level = 1;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.hearts = HEARTS;
    state.wordsDone = 0;
    state.over = false;
    state.usedStarts = new Set();
    state.lastPeeled = -1;
    state.lastPeeledLetter = '';
    dealWord();
    say('Peel one letter to make a real word — down to A or I!', 'info');
  }

  function loseHeart(reason) {
    state.hearts -= 1;
    state.streak = 0;
    let events = EVENT_HEART_LOST;
    if (state.hearts <= 0) {
      state.over = true;
      events |= EVENT_OVER;
      say('Out of hearts!', 'bad');
    } else {
      say(reason, 'bad');
    }
    return events;
  }

  /** Try to peel the letter at `index`. Returns event flags. */
  function peel(index) {
    if (state.over || state.word.length <= 1) return 0;
    if (index < 0 || index >= state.word.length) return 0;
    if (index === state.frozen) {
      say('That letter is frozen solid — peel another one first.', 'info');
      return 0;
    }
    const letter = state.word[index];
    const next = peelAt(state.word, index);
    if (!isWord(next)) {
      state.mistakesThisWord += 1;
      return loseHeart(`“${next}” is not a word.`);
    }
    if (!canFinish(next)) {
      state.mistakesThisWord += 1;
      return loseHeart(`“${next}” is a word, but a dead end — no way down from there.`);
    }
    state.history.push({
      word: state.word,
      frozen: state.frozen,
      golden: state.golden,
      score: state.score,
      streak: state.streak,
    });
    const golden = index === state.golden;
    const gained = PEEL_POINTS + STREAK_POINTS * state.streak + (golden ? GOLDEN_POINTS : 0);
    state.score += gained;
    state.streak += 1;
    if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    state.lastPeeled = index;
    state.lastPeeledLetter = letter;
    state.hintIndex = -1;
    state.hintTimeLeft = 0;
    state.word = next;
    if (next.length === 1) {
      const timeBonus = Math.ceil(state.timeLeft) * TIME_BONUS_PER_SECOND;
      const perfect = state.mistakesThisWord === 0 ? PERFECT_WORD_POINTS : 0;
      const total = WORD_POINTS + timeBonus + perfect;
      state.score += total;
      state.wordsDone += 1;
      state.level += 1;
      say(
        `Word done! +${total}${perfect > 0 ? ' — perfect, no mistakes!' : ''}`,
        'good',
      );
      dealWord();
      return EVENT_PEEL_OK | EVENT_WORD_DONE;
    }
    state.frozen = pickFrozen();
    state.golden = pickGolden();
    say(golden ? `Golden letter! +${gained}` : `+${gained} — “${next}”`, 'good');
    return EVENT_PEEL_OK;
  }

  /** Step back one peel, for points. */
  function undo() {
    if (state.over) return 0;
    const previous = state.history.pop();
    if (!previous) {
      say('Nothing to undo yet.', 'info');
      return 0;
    }
    state.word = previous.word;
    state.frozen = previous.frozen;
    state.golden = previous.golden;
    state.score = Math.max(0, previous.score - UNDO_COST);
    state.streak = previous.streak;
    state.lastPeeled = -1;
    state.hintIndex = -1;
    state.hintTimeLeft = 0;
    say(`Undone. −${UNDO_COST} points.`, 'info');
    return 0;
  }

  /** Light one good letter for a couple of seconds, for points. Returns the index or -1. */
  function hint() {
    if (state.over) return -1;
    const good = finishablePeels(state.word);
    if (good.length === 0) return -1;
    if (state.score < HINT_COST) {
      say(`A hint costs ${HINT_COST} points — you have ${state.score}.`, 'info');
      return -1;
    }
    state.score -= HINT_COST;
    const pick = good[Math.floor(random() * good.length)];
    for (let index = 0; index < state.word.length; index += 1) {
      if (peelAt(state.word, index) === pick) {
        state.hintIndex = index;
        state.hintTimeLeft = 2.5;
        say('Hint: the glowing letter peels cleanly.', 'info');
        return index;
      }
    }
    return -1;
  }

  /** One fixed step: the clock, the hint glow and the message fade. */
  function step(dt) {
    if (state.over) return 0;
    if (state.messageTimeLeft > 0) state.messageTimeLeft -= dt;
    if (state.hintTimeLeft > 0) {
      state.hintTimeLeft -= dt;
      if (state.hintTimeLeft <= 0) state.hintIndex = -1;
    }
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.mistakesThisWord += 1;
      const events = loseHeart('Time! The word slipped away.');
      if (!state.over) dealWord();
      return events;
    }
    return 0;
  }

  /** Set the state outright, for the screenshot scenes: the real state, rendered as-is. */
  function stageForShot(patch) {
    Object.assign(state, {
      word: patch.word,
      score: patch.score ?? 0,
      streak: patch.streak ?? 0,
      bestStreak: patch.streak ?? 0,
      hearts: patch.hearts ?? HEARTS,
      timeLeft: patch.timeLeft ?? WORD_SECONDS,
      level: patch.level ?? 1,
      wordsDone: patch.wordsDone ?? 0,
      mistakesThisWord: 0,
      frozen: patch.frozen ?? -1,
      golden: patch.golden ?? -1,
      hintIndex: patch.hintIndex ?? -1,
      hintTimeLeft: patch.hintIndex >= 0 ? 2.5 : 0,
      message: patch.message ?? '',
      messageKind: patch.messageKind ?? 'info',
      messageTimeLeft: patch.message ? 2.6 : 0,
      lastPeeled: patch.lastPeeled ?? -1,
      lastPeeledLetter: patch.lastPeeledLetter ?? '',
      over: patch.over ?? false,
      history: [],
      usedStarts: new Set(),
    });
  }

  reset();

  return { state, reset, peel, undo, hint, step, stageForShot };
}
