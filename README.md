# u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/MARUGAMIII/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/MARUGAMIII/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Word Peel** — a word game for make.fun's "Build a Word Game People Want to Play" bounty. Peel one letter off the word. Every peel must leave a real word that can still peel all the way down to A or I.

## The twist

Peeling is easy; peeling *somewhere* is the game. A peel that makes a non-word costs a heart — and so does a peel that makes a real word with no way down (a dead end, like peeling MASTER to ASTER). Every round is winnable, because every dealt word is checked to peel down to A or I, and the game always shows how many ways down are left.

Each turn adds two more decisions:

- ❄ **A frozen letter** cannot be peeled this turn — and it is never the only way down.
- ★ **A golden letter** pays +25 when you peel it.
- **Hint (−15)** lights one safe peel. **Undo (−10)** takes a peel back.
- **60 seconds a word, 3 hearts**, a streak multiplier, a time bonus and a perfect-word bonus. Words grow longer (5 → 8 letters) as you survive.

## How to play

Click a letter, or press its number key (1–8). Arrow keys move the cursor, Enter peels. H hints, U undoes, P pauses, Space starts and restarts.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No install, no network — plain static files under `game/`. The dictionary (2,556 common English words) lives in `game/src/words.js`.

Screenshots in `screenshots/` are real renders of the game in desktop Chrome (`?shot=start|play|end&seed=1`), taken with the game's own staging scenes in `game/src/shots.js`.

## Files

- `game/index.html` — the page; `game/src/main.js` — boot and loop
- `game/src/world.js` — the rules and state (peels, hearts, timer, score)
- `game/src/words.js` — the dictionary and the peel-down checks
- `game/src/render.js` — drawing, tiles, HUD, panels
- `game/src/input.js` — keyboard and pointer input
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/config.js`, `game/src/random.js` — tuning and the seeded RNG
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=damar-anggara&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
