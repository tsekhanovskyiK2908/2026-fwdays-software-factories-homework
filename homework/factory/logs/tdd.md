# TDD evidence

Red runs, recorded before the code that satisfies them. All runs: `node factory/hooks/attempts.mjs run US-001 unit-tests`, from `homework/`. Test file: `alerts-statistic/src/app/app.spec.ts`; the hash is the SHA-256 of the file at the red run.

## US-001

### US-001-AC1

- Test: `App > US-001-AC1: shows exactly 10 tabs with the labels of the story, in order`
- Test file SHA-256: `ca82b5bec9dcd0f8de144ede30e65a1dad89a03ca4d154c9d792269b1e1aa440`
- Failure: `AssertionError: expected [] to deeply equal [ …(10) ]` (the app has no tabs)

### US-001-AC2

- Test: `App > US-001-AC2: opens with tab 1 as the only selected tab and as the heading of the result area`
- Test file SHA-256: `38d1d2e4541b2ecd63043efa7870a77171739845d7cb331b55357bdf2fcefa72`
- Failure: `AssertionError: expected [] to deeply equal [ 'Worst day by total alert time' ]` (no tab is marked as selected)

### US-001-AC3

- Test: `App > US-001-AC3: after a click on "<label>" it is the only selected tab and the heading`, one case for each of the 10 labels
- Test file SHA-256: `c48ee5da5c3758bdfacf9a524a38f6a9bd61766ee0dde6e1e3e91f6b55f70181`
- Failure: all 10 cases failed, because a click changes neither the selection nor the heading. Messages as the run printed them, in case order; `Array(1)` is Vitest's own shortening:

| Case | Failed assertion on the selected tab | Message |
| --- | --- | --- |
| 1 | first: the tab clicked first is selected | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ 'Day with the longest single alert' ]` |
| 2 | second: the clicked tab is selected | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ 'Day with the longest single alert' ]` |
| 3 | second | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ 'Longest alert-free streak' ]` |
| 4 | second | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ 'Longest alert-free period' ]` |
| 5 | second | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ 'Longest streak with alerts' ]` |
| 6 | second | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ Array(1) ]` |
| 7 | second | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ Array(1) ]` |
| 8 | second | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ 'Average alert duration by year' ]` |
| 9 | second | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ Array(1) ]` |
| 10 | second | `AssertionError: expected [ 'Worst day by total alert time' ] to deeply equal [ 'Statistics for a date' ]` |

- The heading assertion was not reached in any case.
- Corrected after review by the Architect-agent: the first version of this entry said that all 10 cases failed on the tab clicked first. That is true only for case 1. In cases 2 to 10 the tab clicked first is tab 1, which is already selected, so that assertion passed and the case failed after the second click. The messages above are taken from the output of the red run; the assertion that each one belongs to follows from the test's code.

### US-001-AC4

- Test: `App > US-001-AC4: has only the list and then the result area, and keeps all tabs after every click`
- Test file SHA-256: `fff453172519636801c4fa10acf3013be2424f53a13f228f682f063890665e2e`
- Failure: `AssertionError: expected <h1></h1> …(3) to have a length of 2 but got 4` (besides the list and the result area, the app shows the "Alerts Statistic" heading and the router outlet)
- The position on the screen is not part of this test; the screenshot shows it.

### Removed test: `App > shows the app name`

Removed when US-001-AC4 was made to pass, after its red run. It checked the "Alerts Statistic" heading of the empty project. Requirement 1 of US-001 removes that heading, so the test contradicts the approved story. The US-001-AC4 test now checks that no such text is shown. The `<title>` in `index.html` stays.

### US-001-AC5

- Test: `App > US-001-AC5: renders the list and each of its 10 tabs with Angular Material components`
- Test file SHA-256: `f3dabe87a60c48ecf43984da598e2ff661e9d21337132a7f214cd60c85e791fb`
- Failure: `AssertionError: expected [] to have a length of 1 but got +0` (the Material harness finds no selection list; the tabs were plain list items)

### Review O1 (FE-checker, change c6f8c92c910d): a second sign of the selected tab

- Test: `App > US-001-AC3: marks only the selected tab with a bar, besides its background` (new; the existing tests are unchanged)
- Test file SHA-256: `b18a5bf355f7a71cb544a79459c37d64469de24b87f7e907f8570e99b61db935`
- Failure: `AssertionError: expected [] to deeply equal [ 'Worst day by total alert time' ]` (no tab has a mark besides its background colour)
- Limit of the test: jsdom cannot measure contrast or show the bar on a screen. The contrast is measured from the pixels of the screenshot.

The test above was wrong and is corrected: it looked for a computed `box-shadow` that starts with `inset`. jsdom lists `inset` last, and drops the value when the colour is a `var()`, so it failed with the fix in place too (attempt 1 in `failures.md`). The corrected test looks for a solid left border and also checks that every label starts at the same place. It was run red again, with the style rule taken out:

- Test: the same name
- Test file SHA-256: `8f8f8064aae9e22018b6cf0e6b31911ae2939e93cbad8eb3611e78ee97938d7d`
- Failure: `AssertionError: expected [] to deeply equal [ 'Worst day by total alert time' ]` (no tab has a bar). The counter counted this run, as attempt 2, because the test name had already run once.

Green: 15 of 15 passed with the bar written as three `border-left` longhands. With the `border-left` shorthand the browser showed the bar, but the test still failed (attempt 3 in `failures.md`), because jsdom drops a shorthand that contains `var()`.

Pixels of `US-001_first-tab_9b760bab880f.png`: bar `#005cbb` (x 0 to 3), selected background `#dae2f9`, other tabs `#efedf0`. Contrast of the bar: 5.00:1 to the selected background, 5.55:1 to the other tabs. The backgrounds differ by 1.11:1, as O1 says.
