# Stick Brawl

A stickman brawler that runs in one HTML file: story, online rooms, local party, arcade, survival, a daily challenge, expeditions (a run with upgrades and bosses), sports, a first-person duel and a workshop.

**Play:** open `stick-brawl.html` in a browser. Online play needs an internet connection. Invite links and phones need the files to be hosted on a web server.

## Change the game

Edit the files in `src/`, then build. `stick-brawl.html` is generated, so changes made directly in it are lost.

```
node build.js            build stick-brawl.html
node build.js --check    check that stick-brawl.html matches src/
```

The files in `src/js/` are joined in filename order and share one scope. A file can use what an earlier file declares while the page loads, and anything at all once the game runs.

## Test

The tests need Node and Chrome. Set `CHROME` to the browser's path if it is not found.

```
node tests/run.js              every test, about 2 to 3 minutes
node tests/run.js "^M_"        only the tests whose name matches
node tests/net.js              online play: repair, reconnect, leaving, rematch, emotes (about 45 s)
```

## Rules for gameplay code

Online play and replays run the same simulation on every machine, so:

- State that affects a fight belongs in the snapshot, and random numbers there come from `rnd()`.
- A new rule needs a flag in the replay header. Old replays must keep playing exactly as they were recorded.
- Drawing, sound and menus must never change the simulation.
