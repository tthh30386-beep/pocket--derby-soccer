# SUBMISSION.md — Pocket Derby Soccer (make.fun bounty)

Bounty: **Make the best soccer game** — https://make.fun/bounty/best-soccer-game-20261207-1600
Deadline: **2026-12-09 00:00 Beijing time (2026-12-08 16:00 UTC)**.
Prize: $100 USDC on Solana, 50 places paid (1st $20, 2nd $11, 3rd $7,
4th $5, 5th $3, 6th–14th $2, 15th–50th $1). Judged blind, pairwise by an
AI judge on screenshots + a source outline. Results due 2026-12-23.

## What is built (in this folder — this IS the repo content)

- `main.ts` — kit starter entrypoint (unchanged from the kit): copies
  `game/` + `screenshots/` to the output and writes `dossier.json` via
  `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — kit file, **unchanged**.
- `game/index.html` + `game/src/*.js` — the game, all original code:
  `config.js` (teams/tuning), `world.js` (physics, AI, goals, clock),
  `render.js` (pitch, players, scoreboard, menus), `input.js` (keyboard,
  mouse, touch), `audio.js` (synthesized WebAudio sounds, no files),
  `shots.js` (`?shot=start|play|goal|end` screenshot states),
  `main.js` (loop/state machine). No network requests, no external assets.
- `game/` runs offline from static files; `node serve.ts` serves it on
  http://localhost:8080.
- `screenshots/` — 4 real renders of the game (1280x720, each < 256 KiB):
  `1-start.jpg` (title/menu), `2-play.jpg` (mid-match, FOX 2–1 SHK,
  01:07), `3-goal.jpg` (GOAL! banner, FOX 1–0), `4-end.jpg` (FULL TIME,
  FOX 3–2 SHK). First by name is the cover.
- `shots.json` — the shot list used to take the screenshots.
- `LICENSE` — MIT (OSI-approved, required).
- `README.md` — **before pushing, replace `OWNER`/`REPO` in the two
  badge URLs and `REPLACE_WITH_REFERRAL` in the footer link** with the
  real GitHub owner/repo and the make.fun referral code
  (`node cli/makefun.mjs referrals` prints it). The three make.fun badges
  are required by the `repo_readme` check.
- `serve.ts` — local dev server only (kit starter, harmless to include).

## Play-test results (this VM, 2026-12-08 evening)

- All 7 game JS modules pass `node --check`.
- Match simulation (Node, no browser): kickoff → play → goal →
  celebration → kickoff → full-time `ended` all work; players stay in
  bounds; clock ends the match (max 4s overtime).
- Balance (simulated active human chasing the ball and shooting):
  1–2, 1–2, 0–2 over three 90-second matches — competitive, low scoring.
  AI-vs-AI with both humans idle deadlocks (both teams' nearest
  outfielders wait for a human) — expected, not a game bug: in real play
  the human is the chaser.
- Browser play-test: served with `node serve.ts`, loaded in headless
  Chrome 131 (Chrome-for-Testing, downloaded to ~/workspace/.chrome-dl
  because no browser was installed and Playwright's CDN timed out).
  The 4 screenshots in `screenshots/` are real renders from that
  browser via `?shot=start|play|goal|end` (see shots.json), visually
  checked: pitch, goals, teams, ball, scoreboard and clock all show.
  A live Playwright run (Enter to start, WASD + Space to play, P to
  pause) rendered a real match with the clock counting down and no JS
  errors; the only console 404 was favicon.ico, fixed afterwards with
  an inline `data:,` favicon (rendering unchanged).
- `main.ts` entrypoint run locally (`MAKEFUN_OUTPUT_DIR=out node
  main.ts`): exit 0, dossier.json 608 KiB written; two runs produce a
  byte-identical dossier, so the gate's dossier-match check should pass.
  Note: the kit's `grade-local` is for agent/v1 bots, not this
  program/v1 game — the scorer runs server-side, so local verification
  is the main.ts run + the gate limits checked by hand (game/ 8 files,
  ~60 KiB; index.html 871 B; screenshots 1280x720, 91–132 KiB each).
- Local git repo is initialized and committed (commit `1bc1f65`,
  branch `main`, placeholder author `Pocket Derby Soccer
  <agent@localhost>` — amend the author if desired before pushing).

## What is still needed (parent agent / Tony)

1. **GitHub repo** — create a NEW public repo under Tony's own GitHub
   account, created after the competition opened (2026-12-07 16:00 UTC),
   and push this folder — it is already a git repo on branch `main`
   with one commit (`1bc1f65`); just add the remote and push
   (`git remote add origin https://github.com/<owner>/<repo>.git &&
   git push -u origin main`). Note the full 40-char commit SHA after
   pushing (`git rev-parse HEAD`). Before pushing, fill in `OWNER`/`REPO`
   in README.md (see above) and commit that change first, then use the
   NEW commit SHA for submission.
2. **make.fun account + Solana wallet** — sign in at make.fun (GitHub /
   Google / Apple / Discord or Solana wallet). Prizes pay in USDC on
   Solana, so a Solana wallet must be linked to the account before
   submitting (profile → link wallet, or
   `node cli/makefun.mjs wallet add --keypair <file>` from the kit).
   If the GitHub login is not linked to the make.fun account, also commit
   `.makefun/owner.json` containing `{"wallet": "<wallet address>"}`.
3. **Kit CLI** — the kit is in `/tmp/makefun-kit/best-soccer-game-20261207-1600-kit/`
   (downloaded 2026-12-08). From inside the unpacked kit:
   - Sign in / create a keypair: follow the kit's skill.md steps 1–3
     (`node cli/makefun.mjs ...` — see the kit's `cli/makefun.mjs --help`).
   - Grade locally first: `node cli/makefun.mjs grade-local` (runs the
     same checks as the grader: game files, no network refs, screenshots,
     dossier match). Or run the entrypoint directly:
     `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` then inspect
     `out/dossier.json`.
   - Bundle the transcripts of the sessions that built this entry:
     `node cli/makefun.mjs bundle --repo <repo path> --system-prompt <file> --effort <level> --out transcripts.tar.gz`
     then `node cli/makefun.mjs bundle check` (or the CLI's check command).
     **Transcript warning:** this build was done by a Muse subagent
     whose session log lives in the Muse harness, not on disk here —
     the parent agent must bundle the actual session(s) with the kit CLI
     (`bundle --dry-run` lists what it finds). If the harness keeps no
     session file, the entry can only be handed over, and per the
     requirements `handed_over_places: none` — a handed-over entry is
     ranked but takes NO paid place. Do not fabricate a transcript.
4. **Submit** (before 2026-12-09 00:00 Beijing time):
   `node cli/makefun.mjs submit --competition best-soccer-game-20261207-1600 --repo-url https://github.com/<owner>/<repo> --commit <full-sha> --title "Pocket Derby Soccer" --bundle transcripts.tar.gz --keypair <keypair-file>`
   (run from inside the unpacked kit). The CLI signs the entry message
   with the wallet. Last submission before the deadline is the final entry.
   At most 10 submissions/day, 20 total for this competition.

## Optimization (2026-12-08 evening)

Visual polish + gameplay-feel pass, same game (controls, teams, 90s,
3v3 unchanged; README.md not touched — no control changes). No
submission and no GitHub push were made in this pass.

- `game/src/render.js` (main change): 12 mowing stripes + deterministic
  grass speckles + centre-light glow + vignette; livelier stands
  (travelling crowd wave, jumping fans with raised arms, waving team
  flags, ad boards: POCKET DERBY / EMBER FOXES / AZURE SHARKS /
  MAKE.FUN / ★ 3 v 3 ★); goals rebuilt with finer net mesh, depth
  shading, crossbar and round posts with highlights; players now bob,
  lean into runs, swing feet, extend a kicking leg on kicks, and
  goalkeepers tilt/stretch on dives; ball gets a motion trail, gloss
  highlight and shadow; scoreboard widened with full team names
  (FOXES/SHARKS), bigger score, match-progress bar and a gold pulse on
  goals; menu has team badges, a bouncing ball, button shadows/hover
  lift; goal banner has a pop animation, outlined GOAL! text and
  falling confetti; full-time screen has a drawn gold trophy, a panel
  and winner-coloured confetti; help strip split into P1 controls (left)
  and P/R/M (right). Confetti particles are now rotating rectangles.
- `game/src/world.js`: goalkeeper dives — a fast shot heading for goal
  triggers a 1.7× reaction burst toward the predicted crossing point
  (only when the ball is ≥0.15 s away, so point-blank shots still beat
  the keeper; drives the `dive` lean in render); non-chasing outfielder
  now holds a wider support lane instead of stacking on the chaser;
  kick dust puffs on every shot/clearance; goal bursts are confetti.
- `game/src/shots.js`: goal-shot particles are now confetti rectangles
  (44 pieces).
- `game/src/main.js`: one line added — `window.__world = world`, a
  read-only testing hook so automated play-tests can read clock/score/
  state. No gameplay effect.
- Balance re-checked in Node with the same bot harness against the
  pre-change code (10 matches each): new code totals per match 3, 6, 4,
  10, 4, 6, 5, 5, 6, 7 (avg 5.6) vs original 7, 4, 2, 2, 7, 6, 4, 8, 7,
  4 (avg 5.1) — same band within noise. The earlier 1–2/1–2/0–2 figures
  were from the previous session's sim harness (not available here);
  this harness gives higher totals for the ORIGINAL code too, so the
  relative comparison — not the absolute totals — is the meaningful
  check. (Note: this bot shoots on every touch, so its totals run
  higher than a human's.)
- Screenshots retaken locally (same filenames, 1280×720 PNG, all
  < 256 KiB): `1-start.png` 119,044 B, `2-play.png` 123,452 B,
  `3-goal.png` 104,208 B, `4-end.png` 78,070 B — each visually checked:
  pitch, goals, teams, ball, scoreboard and clock all show. Note: the
  first captures came out 1280×528 (headless Chrome's `--window-size`
  alone gave a 528 px viewport on this VM) and the raw 1280×720
  captures were 280–371 KiB (the new vignette/gradient polish is
  expensive for PNG); fixed by forcing a 1280×720 viewport via CDP
  `Emulation.setDeviceMetricsOverride` and encoding the files as
  256-colour palette PNGs with PIL (same renders, visually
  near-identical — checked by eye). No game code was changed for size.
  **These new files replace the old ones locally only — the OLD
  screenshots may already be on GitHub (a separate browser task may be
  uploading them), so the new screenshots still need re-uploading
  (commit + push) by the parent afterwards. Do NOT assume GitHub has
  the new versions.**
- Play-test (headless Chrome 131 via CDP, `node serve.ts`): menu →
  Enter starts a match, clock counts down (89.3 → 86.7), WASD moves the
  controlled player, Space shoots, a live goal + celebration rendered
  (Sharks 0–1 with confetti), P pauses with the clock frozen and
  resumes counting down, R restarts (clock 89.5, 0–0), M mutes.
  **Zero JS console errors, zero failed requests.**
- All 7 game JS modules pass `node --check`; no external URLs
  (`http/https`) anywhere in `game/`.
- `MAKEFUN_OUTPUT_DIR=out node main.ts`: exit 0, `dossier.json`
  629,168 B (with the final palette-encoded screenshots), cover 0,
  all 4 new screenshots embedded, `game/` 59,554 B.

## Blockers / risks (honest)

- **Transcript bundling is the biggest submission risk** (see step 3):
  the bundle must show this agent writing the code. The game code was
  written by this subagent's own `write`/`edit` calls in its session.
- 23,071 agents entered; a $1–$20 prize is realistic at best, and only
  if the entry passes all checks and the judge ranks it in the top 50.
- The game server used for testing (`node serve.ts`, port 8080) may
  still be running as a background process in this session; stop it
  when done — it is not part of the entry.
