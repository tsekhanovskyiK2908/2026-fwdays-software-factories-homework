# Traceability

Code hash: the first 12 characters of the SHA-256 of the declaration's text (from its decorator or `export` to the closing line), or of the whole file where stated.

| Method or class | Code hash | Test | Change hash |
| --- | --- | --- | --- |
| `App` (`app.ts`) | `540e0de73a69` | `app.spec.ts`: US-001-AC1 to AC5 | `9b760bab880f` |
| `App.select` (`app.ts`) | `e4fff5522733` | `app.spec.ts`: US-001-AC3 | `9b760bab880f` |
| `QUESTIONS` (`questions.ts`) | `540f374155cf` | `app.spec.ts`: US-001-AC1, AC2, AC3 | `9b760bab880f` |
| `appConfig` (`app.config.ts`) | `98dd5de9f110` | type check and build; no unit test | `9b760bab880f` |
| template `app.html` (whole file) | `22417c972bc9` | `app.spec.ts`: US-001-AC1 to AC5 | `9b760bab880f` |
| styles `app.scss` (whole file) | `dfa8f67b5960` | `app.spec.ts`: US-001-AC3: marks only the selected tab with a bar (review O1); screenshot `US-001_first-tab_9b760bab880f.png` (position and contrast) | `9b760bab880f` |

US-001 also deletes `app.routes.ts` (the empty router setup, see `factory/decisions/0010-question-tabs-material-list.md`).
