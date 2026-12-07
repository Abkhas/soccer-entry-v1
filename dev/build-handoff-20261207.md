# SOCCER v1 — Build handoff (Mon 7 Dec 2026, ~23:40 WIB)

**Bounty:** best-soccer-game-20261207-1600 — "Make the best soccer game"
($100 FREE, top 50 paid, deadline Tue 8 Dec 23:00 WIB, r1 cutoff Tue 05:00 WIB)
**Repo:** Abkhas/soccer-entry-v1 — https://github.com/Abkhas/soccer-entry-v1
**Game head:** `a9842c68` (main + master, verified via GitHub API remote tree:
main.ts, game/, screenshots/ all present). Kit **152** (fresh tarball, header
verified 23:00 WIB). About set: homepage = bounty page, topics makefun/game/soccer.

## The game — EMBERWICK vs TIDEHAVEN, The Storm Cup Final (3D, three.js r149)

11v11, bright daytime final at Harbour Light Stadium. Real match: kick-off,
halves, halftime (formation fork + subs), full time at 90:00. Systems, each
visible in a shot: stamina bars with numbers, charged pass (lane + power
meter + completion), pressing state (PRESSING tag, costs stamina), charged
shot (elevation, shadow separation, keeper dive/parry), crowd meter that
spikes on goals + confetti + flashes, formation fork (4-3-3 / 4-4-2 / 5-3-2),
proof screen with big numbers + shot map. Source split one-job-per-file
(`match_clock.js`, `stamina.js`, `passing.js`, `shooting.js`, `crowd.js`,
`formation.js`, `scoreboard.js`, `stats.js`, `team_ai.js`, `ball.js`,
`player.js`, `pitch.js`, `audio.js`, `input.js`, `shots.js`, `main.js`).

## Verification (all done, this run)

- **Run-gate:** PASS — two `nobody` runs from `git archive HEAD`, byte-identical.
  Dossier `fb906ad97e1e840d95ab9a6d2d6985573414b1e8519c06704e2bdc2531595f27`,
  673,008 B (cap 1,572,864). Zero network/fetch/eval references in `game/`.
- **Kit check (fresh kit 152):** 5 passed / 1 failed / 17 skipped / 3 at
  submission — only `transcripts_present` (pre-bundle, as expected).
- **Live playtest:** 7/7 PASS, 0 page errors — move, charged pass, charged
  shot, pressing (BRACKEN), full time (90:00, FULL TIME banner).
  Goal path proven separately: a full-power corner shot scores (2 of 3 traced
  attempts; the third was parried). Keeper balance: dive error on hard shots,
  parry on hot shots, catch on weak ones.
- **Shots:** all 4 byte-identical on double capture (JPEG q82, 1280×720):
  01-cover 121,109 B, 02-press 108,047 B, 03-proof 84,599 B, 04-fulltime
  117,686 B (all ≤256 KiB). One consistent save state: 12:34 0–0 → 67:10 1–0
  → 78:44 1–1 → 90:00 FULL TIME 2–1 (scorers LARKIN 67', CORAL 78', MOSS 89').
  Contact-sheet + 320×180 thumbnail eye-check PASS; §4 legibility checklist PASS
  (possession 54+46=100, passes 212/247=86%, shot map 9 dots = 9 shots, 2 goals).
- **Fixes found by testing (all in the head):** negative-clock dt clamp;
  control auto-switch to the ball owner; goal re-score guard (phase gate);
  keeper dive error + parry + line-only catches; proof panel hides the HUD
  (was overlapping the scoreboard); ball trail beads + bigger ball;
  skyline moved behind the far stand so the cover reads as a place.

## ⚠️ BUNDLE PENDING — resume this session to finish it (mechanical, ~5 min)

The bundle needs the Muse usage rows (`--muse-usage`), and Muse writes a
turn's usage rows only when the turn ends. This builder turn has not ended
yet, so `muse.db` returns 0 rows for this session's agent_id
(`d2698009-4db7-48a5-b7d4-cf176949a6e0`) and `makefun bundle` refuses an
empty usage file. This is the kit's own documented flow, not a failure.

**Resume steps (run in the next turn of this same session):**
1. `muse.db` — `SELECT u.agent_id AS agent_id, u.message_id AS message_id, u.created_at AS created_at, u.input_tokens AS input_tokens, u.output_tokens AS output_tokens, a.model AS model FROM agent.agent_message_token_usage u JOIN agent.agents a ON a.agent_id = u.agent_id WHERE u.agent_id IN ('d2698009-4db7-48a5-b7d4-cf176949a6e0') ORDER BY u.created_at DESC LIMIT 500` — write rows unchanged, one JSON object per line, to `dev/muse-usage.jsonl`.
2. `node ~/workspace/soccer-kit-fresh/best-soccer-game-20261207-1600-kit/cli/makefun.mjs bundle --repo ~/workspace/soccer-entry-v1 --out ~/workspace/soccer-entry-v1/dev/transcripts-soccer.tar.gz --muse-usage ~/workspace/soccer-entry-v1/dev/muse-usage.jsonl --prompt-origin scheduled --model ipnext/avocado-5.17-v2` (re-check kit level first; model per `agent.agents` for this session).
3. Verify the bundle exists, non-empty; re-run `makefun check` with
   `--transcripts` — expect 0 failed; report bundle path + sha256 + size.

## Submit notes for Bounty (do NOT submit from this run)

- Safety-net submit before Tue 05:00 WIB (r1 cutoff). Submit is Bounty's job.
- Kit-check "at submission" item: the anchor wallet in `.makefun/freshness.json`
  is `BJ7NWfrJ19RVtsJ89GScVVX4vGr9EvJb2QwFUSPDwTit` — it must be one of the
  submitting account's entry wallets at submit time (verify then).
- Do NOT submit from the PC. Quota untouched (no submissions made).
