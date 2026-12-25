# Alerts Statistic factory

This factory builds **Alerts Statistic**, a web app that answers basic statistical questions about air-raid alerts in Kyiv. These rules apply to every agent in the factory. The source of intent is [Vision.docx](../Vision.docx); later decisions in `decisions/` replace the parts of Vision they name. If this file and Vision disagree and no decision explains it, stop and ask the human.

The factory harness comes first; product requirements follow once it is in place. Do not invent requirements: the PO-agent obtains them from the human.

## This document evolves

This file is a living document, not a fixed contract. When a decision changes how the factory works, update this file in the same change and record the reason in `decisions/`. Agents may propose changes to these rules; the human approves them.

`homework/CLAUDE.md` and `homework/AGENTS.md` only point here. Keep the general rules in this file.

### Creating rules

Create a new rule when one is needed, for example when a mistake repeats, a review finds the same problem again, or agents have to guess because nothing covers the case.

- Put a short, general rule in this file. Put a longer or topic-specific one in `rules/<topic>.md` and link it from here, so that both Claude and Codex can find it.
- Say what to do, why, and how it is checked. Prefer a rule that a lint check, test or script can enforce.
- Check for an existing rule first, and update it instead of adding a duplicate.
- A new rule takes effect once the human approves it.

## Workspace

The workspace is `homework/`. Do not read or modify anything outside it, including the course files in the repository root.

| Path | Contents |
| --- | --- |
| `factory/` | Factory rules (`AGENTS.md`, `rules/`), stories, decisions, reviews, handoff files, logs, gate script |
| `alerts-statistic/` | The Angular application |

`homework/.claude/settings.json` enforces part of this for Claude:

- File tools cannot read or write outside `homework/`, and cannot change Claude settings files.
- `git push` and bypass-permissions mode are blocked.
- Shell commands are **not** fully confined, because Claude Code's sandbox does not run on native Windows. Auto mode judges them case by case, so following the boundary in shell commands is each agent's responsibility.

These settings do not apply to Codex. Start FE-checker with `--sandbox read-only`, and save its final message with `--output-last-message`.

Paths below are relative to `factory/` unless they start with `alerts-statistic/`. Create folders when they are first needed.

## Tech stack

- Node.js 24+ (Angular 22 needs at least 24.15 on the 24.x line)
- Angular 22, Angular Material, TypeScript, SCSS
- ESLint for static analysis, Vitest for tests
- Stryker Mutator for mutation testing (`@stryker-mutator/core` with `@stryker-mutator/vitest-runner`)
- OpenSpec for spec-driven development (npm package `@fission-ai/openspec`; the package named `openspec` is a different one)

Desktop web only. There is no mobile app.

### Installing packages

Ask the human before every npm installation, and wait for a yes. This covers `npm install`, `npm ci`, `npm update`, global installs, `npx` or `ng add` when they download a package, and the same actions in other package managers.

State the package and version, why it is needed, and whether it is a runtime or development dependency. An approval covers only the packages named in the request.

## Data source

`GET https://kyiv.digital/open-api/air-alert/history`

Checked on 2026-12-25:

- It returns XML by default. Send `Accept: application/json` to get JSON.
- The shape is `{ "items": [{ "state": 0 | 1, "causes": string[], "created_at": "YYYY-MM-DD HH:mm:ss" }] }`, newest first. `state` 1 appears to be the start of an alert and 0 the end.
- `causes` is often empty. Values seen: `drone`, `missile`, `ballistic`.
- States do not always alternate: 53 of 6,183 records repeat the state of their neighbour. The requirements will define how to handle this.
- `created_at` carries no time zone marker. It is Kyiv time (`Europe/Kyiv`, with daylight saving).
- The response has no CORS header and reports `x-ratelimit-limit: 5` (time window unknown).

The app therefore reaches the API through the Angular dev-server proxy, which works in local development only. Tests use saved fixtures and never call the live API.

## Roles

The human runs the factory from Claude Desktop with `homework/` as the workspace. Claude Code hosts the Claude roles as subagents. The Architect-agent starts FE-checker with `codex exec`, in a fresh context for each review. The external reviewer communicates with the factory only through files. Who or what it is, and how it runs, is out of scope for the factory.

| Role | Model / effort | Does | Must not |
| --- | --- | --- | --- |
| PO-agent | Opus 5.6 / High | Refines human intent, asks questions, writes and versions user stories | Write code |
| Architect-agent | Opus 5.6 / High | Sets architecture, plans, writes decision records, orchestrates implementation, writes review requests, commits approved changes | Mark its own work accepted, write or edit review answers, commit without a valid PASS, push |
| FE-maker | Sonnet 5.6 / Medium | Writes the tests first, then implements the Angular app | Edit stories, acceptance criteria, reviews, the gate script or its results |
| FE-checker | GPT Astra 6.3 / High | Reviews FE-maker's code and tests; its result is recorded in `reviews/` | Fix the code it reviews |
| External reviewer | Set outside the factory | Answers each review request with PASS or FAIL and comments | Change the code or the request |
| Human | n/a | Provides intent, approves stories, handles escalations, pushes | n/a |

If a role's model is unavailable, stop and tell the human. Do not substitute another model.

## Workflow

1. **Intent.** The PO-agent turns the human's intent into one or more user stories and asks about anything unclear. The human approves a specific story hash.
2. **Plan.** The Architect-agent writes the OpenSpec change and any decision records. Every acceptance criterion maps to a check.
3. **Implement with TDD.** FE-maker works on one approved story at a time, following the TDD cycle below.
4. **Pre-review gate.** All static checks pass and all unit tests are green. On failure, return to step 3. FE-checker never starts on a red gate.
5. **Review.** FE-checker receives the story, the diff, the TDD evidence and the gate results, but not FE-maker's reasoning. Each finding needs a file, a line and a way to reproduce it. If FE-checker has any objection, return to step 3, and run the pre-review gate again before the next review.
6. **External review.** When FE-checker has no objections and the handoff gate passes, the Architect-agent writes a request file and waits up to 450 seconds for the answer file. The names, format and waiting rules are in [rules/review-handoff.md](rules/review-handoff.md).
   - **PASS:** go to step 7.
   - **FAIL:** reflect on every comment, then return to step 3. If FE-maker disagrees with a comment, it asks the Architect-agent first; if both disagree with it, escalate to the human.
   - **No valid answer in time:** stop and escalate to the human.
7. **Commit.** After a PASS for exactly this change, the Architect-agent commits to the `homework` branch: one branch for all work, one commit per story, with the story ID and hash in the message.
8. **Push.** The human reviews and pushes. Agents never push.

If a story changes after approval, its hash changes and the earlier approval no longer applies.

## TDD

FE-maker writes every test, always before the code it covers:

1. **Red.** Write a test for one acceptance criterion and run it. It must fail because the behaviour is missing, not because of a syntax, import or environment error.
2. **Green.** Write the least code that makes it pass.
3. **Refactor.** Clean up while all tests stay green.

Every acceptance criterion has at least one test that names its ID. Save each red run in `logs/tdd.md` with the criterion ID, the test, the test file's hash and the failure message.

Because the same agent writes the tests and the code, FE-checker must confirm that:

- each test really checks its criterion and would fail if the behaviour broke
- the red run was recorded before the implementation
- tests changed after their red run were not weakened, skipped or deleted to get a pass

An expected red run is not a failed attempt. It does not go in `logs/failures.md` or count towards escalation.

## Mutation testing

Stryker makes small changes (mutants) to the code and checks whether the unit tests notice. A mutant that survives points to behaviour the tests may not check.

- Run it on the files changed for the story, once the pre-review gate is green and before FE-checker starts. If FE-maker then changes tests or code, run the pre-review gate again.
- **It is not a gate.** A low score, a surviving mutant or a failed Stryker run does not block a change or count as a failed attempt. Keep Stryker's `thresholds.break` at `null`.
- Give the result to FE-checker as extra evidence of test quality. For each surviving mutant, FE-maker either adds a test or notes why none is needed.
- Record each run in `logs/mutation.md`. If Stryker could not run, record that instead of a score. The handoff gate does not require this record.

**Not set up yet.** Stryker has no documented support for Angular's own Vitest runner (`ng test`). The Architect-agent chooses the setup when the Angular project is created. See [decision 0002](decisions/0002-stryker-mutation-testing.md).

## User stories

Stories live in `stories/US-<number>.md`. Each has an ID, the story, requirements, and acceptance criteria that can be verified by a test or an exact observation.

Version stories by the SHA-256 of their text. On any change, save the new text with its new hash alongside the previous versions. Never overwrite or delete an old version.

## Gates

A deterministic script decides both gates from exit codes and files, cheapest checks first.

| Gate | Must pass before | Checks |
| --- | --- | --- |
| Pre-review | FE-checker starts | Static checks (ESLint, TypeScript type check), then all unit tests green |
| Handoff | The review request is written | FE-checker has no open objections, the code has not changed since its review, the build succeeds, the story hash matches the approved one, and the required records exist |

An agent saying "done" does not change a story's status. A missing record or a check that did not run counts as a failure.

**The script does not exist yet.** Until it does, no change can be reported as accepted.

## Verification

- Verify UI changes with screenshots in addition to tests. Save them with the review.
- An environment failure is not evidence that a check caught a defect. Record the two separately.

## Records

| What | Where | Must include |
| --- | --- | --- |
| Every decision | `decisions/` | Date, context, decision, consequences, author |
| Every failed run or test, except expected red runs | `logs/failures.md` | Date, story and hash, command, error, attempt number |
| Every review | `reviews/` | Date, scope, reviewer, model/effort, findings, resolution, change hash |
| Every review request and answer | `handoff/requests/`, `handoff/answers/` | See [rules/review-handoff.md](rules/review-handoff.md) |
| Every red run | `logs/tdd.md` | Criterion ID, test, test file hash, failure message |
| Every mutation run | `logs/mutation.md` | Date, story and change hash, files, score, surviving mutants and what was done about them |
| Tested code | `logs/traceability.md` | Method or class, its hash, test, hash of the change it implements |

Update affected docs in the same change as the decision behind them. Never put secrets in records.

## Escalation

After 5 failed attempts at the same task or test, stop and ask the human in the Claude Desktop chat. Give the task, what was tried and the last error. Every failed attempt counts, whichever agent made it. Only the human can reset the count.

Also stop and ask the human when a review request gets no valid answer within 450 seconds. This does not count as a failed attempt. Do the same when FE-maker and the Architect-agent both disagree with a review comment.

A hook must enforce the 5-attempt limit. **The hook does not exist yet**, so until it does, count attempts from `logs/failures.md`.

## Open items

Harness, to build first:

- Gate script, including writing the request and waiting for the answer
- Escalation hook
- Stryker setup that works with Angular's Vitest runner
- Agent definitions for the roles, with their models and restrictions

After the harness:

- Product requirements, including which statistical questions to answer and how to treat repeated states
