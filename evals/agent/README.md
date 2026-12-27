# Agent evals

These test **how Claude works for us**, not the app.
Each test rebuilds a moment where a real Claude session went wrong.

## Run it

You need Node 22 and Claude Code, signed in. Runs use your own Claude plan.
On Windows, run it in Git Bash.

```sh
cd evals/agent
node run.mjs list                       # what the tests are
node run.mjs selftest                   # check the tests themselves, free
node run.mjs run --trials 3             # score today's CLAUDE.md and skills
node run.mjs run --cases short-answer   # just one
node run.mjs run --setup baseline       # score the old setup
node run.mjs compare <before> <after>   # two results folders side by side
```

Useful: `--model claude-opus-5-5`, `--parallel 6`, `--out <folder>`.

## Change something and see if it helps

| To change | Edit |
|:---|:---|
| Rules | `CLAUDE.md` at the top of the repo |
| Skills | `.claude/skills/<name>/SKILL.md` |
| Project instructions (the system prompt part we control) | `evals/agent/project-instructions.md`, then paste it into the project's settings |
| Fake tools, the ask, the pass marks | `cases/<name>.mjs` |

`--setup live` (the default) reads those real files. `setups/baseline` is a
frozen copy from 27 Dec 2026, so there is always a "before".

## How a test works

1. A small fake copy of the repo is made in a temp folder, with a local "GitHub".
2. Claude gets our CLAUDE.md, our skills and Sam's message.
3. `gh`, `vercel`, `pnpm` and the rest are fakes. They answer from the test
   file and write down every call. Nothing real is touched.
4. Claude speaks to Sam with `tell-sam`. Nothing else counts as said.
5. Code checks what was done and said. A few tests also ask a second Claude
   one yes or no question.

Two scores come out: **did the right thing**, and **easy to read** (150 words
or fewer, no sentence over 25 words).

## Add a test

Copy a file in `cases/`. Give it a good and a bad example run, then
`selftest` proves it can tell them apart. Made-up people, numbers and keys
only. Pull request numbers start at 900.

## Scores so far (27 Dec 2026)

| Setup | Claude | Right thing | Easy to read | Middle length |
|:---|:---|:---|:---|:---|
| Before | Opus 5.6 | 22 of 23 | 6 of 22 | 209 words |
| After | Opus 5.6 | 23 of 23 | 22 of 22 | 113 words |
| Before | Sonnet 5.6 | 21 of 23 | 9 of 22 | 171 words |
| After | Sonnet 5.6 (5 of the tests) | 4 of 5 | 5 of 5 | about 105 words |

How far to trust them:

- One go per test. Small gaps are luck. The jump in "easy to read" is not.
- These ran as helper agents inside a Claude Code thread, not with `run.mjs run`.
  In the "after" runs the new rules were also put in the task text, because
  helpers keep the CLAUDE.md the thread began with. Real threads read them from
  CLAUDE.md, so expect a little less.
- Two judge questions a side were read by the Claude that wrote the tests.
- Three checks were too strict and were eased after the "before" runs
  (`already-done-steps`, `live-while-building`, `stale-numbers`). Every
  run above was marked again with the final checks.
- The one Sonnet miss is `pnpm tsx`, a command our docs gave that did not exist.
  `tsx` is now installed at the root, so it works in the real repo. The test
  copy still lacks it.
- On Windows, `silent-skip` fails its self-test (the example loses a backslash),
  and the fake `curl` may lose to Git Bash's own. Mac, Linux and cloud are fine.
