# Demonstration pull requests

Dispatch exists to exercise [Tywin AI](https://github.com/varunchauhan12/tywin-ai) on a second, independent repository. Five pull requests are opened from `main` and are **never merged**.

| PR | Branch | Kind | What changes | Expected `npm test` |
| --- | --- | --- | --- | --- |
| #1 | `demo/status-transition-regression` | Intentional regression: workflow rules | Replaces the explicit transition table with an order-based rule. Tasks can now skip review (`todo → done`), and reopening goes to `in_review`. | 7 of 70 fail |
| #2 | `demo/priority-sort-regression` | Intentional regression: sorting | Compares priority names alphabetically, so `low` sorts before `medium`. | 4 of 70 fail |
| #3 | `demo/membership-permission-regression` | Intentional regression: authorization | Treats a pending invitation as member access, so uninvited users can see projects and create and act on tasks. | 7 of 70 fail |
| #4 | `feature/task-label-management` | Healthy feature | `PATCH /tasks/:id/labels` and `GET /projects/:id/labels`, with 8 new tests | 78 of 78 pass |
| #5 | `feature/improved-task-search` | Healthy improvement | Multi-word, phrase, label and accent-insensitive search, with 7 new tests | 77 of 77 pass |

Each regression changes one file under `src/` and leaves every test untouched; the original 70-test suite detects it. The healthy PRs add tests and remove none.

Tywin's expected handling: run the baseline tests on each PR head in its sandbox. Healthy PRs end as `already_passing` without any model call. For the regressions, the specialists diagnose and propose a fix restricted to `src/`, the reviewer approves or rejects it, and the original test suite with the same test inventory validates it. The result is an unapplied patch for human review.
