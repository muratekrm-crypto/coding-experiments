# Accessibility review

Target: WCAG 2.2 AA for the whole web app, in both themes, from 320 px wide upwards, by keyboard
and with a screen reader. Method: automated scans over every main page, followed by the
keyboard, focus and announcement behaviour exercised in component and end-to-end tests. Each
finding below is fixed with a test that now fails if it regresses.

## 1. Automated coverage

| Check                                                                                                  | Where                                                                                                                                            | Result                                                        |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| axe (WCAG 2.0–2.2 A/AA, serious + critical) at each step of every feature flow                         | `e2e/tests/*.spec.ts` (≈ 60 calls across onboarding, issues, issue detail, chat, docs, settings, inbox/search/dashboards, automations, projects) | Pass                                                          |
| axe on all 14 main pages at 320 px and 1440 px                                                         | `e2e/tests/90-responsive.spec.ts`                                                                                                                | Pass                                                          |
| axe on all 14 main pages in the **dark theme** (contrast of the dark palette)                          | same file                                                                                                                                        | Pass (added by this review; dark mode had no coverage before) |
| Landmark rules of **any** impact (`region`, `landmark-unique`, one `main`, one `h1`)                   | same file, `expectLandmarks`                                                                                                                     | Pass after the fixes below                                    |
| Reflow (1.4.10): no horizontal scroll, main region does not overflow, at 320/375/768/1024/1440/1920 px | same file, 14 pages per width                                                                                                                    | Pass                                                          |
| Moderate and minor findings (full axe run, best-practice tags) over the 14 pages                       | one-off probe, results below                                                                                                                     | 15 findings, all fixed                                        |
| Components: names, roles, keyboard, focus, live regions                                                | 18 component test files assert keyboard handling, focus moves or announcements                                                                   | Pass                                                          |

## 2. Findings

| #   | Finding                                                                                                                                                                                 | WCAG                     | Fix                                                                                                                                | Test                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| A1  | On narrow screens the top bar (menu button, organization name) was outside every landmark, on every page (axe `region`, moderate, 14 pages)                                             | 1.3.1, 2.4.1             | The top bar is a `<header>` (banner)                                                                                               | `expectLandmarks` in `90-responsive.spec.ts`               |
| A2  | The sidebar's "Spaces" section and the documents page's own "Spaces" section were two regions with one name (`landmark-unique`). Six sidebar regions also made landmark navigation long | 1.3.1, 2.4.1             | Sidebar sections (teams, spaces, favorites, channels, direct messages, saved views) are named groups inside the primary navigation | Same; `saved-views-discovery.test.tsx` uses the group role |
| A3  | Archive channel dialog said both "can be unarchived" and "cannot be undone"                                                                                                             | 3.3.4 (error prevention) | Non-destructive dialog                                                                                                             | `channel-details.test.tsx` (bug hunt round 5)              |
| A4  | Charts: the "show as table" view was a scrollable region that keyboard users could not reach (`scrollable-region-focusable`)                                                            | 2.1.1                    | Focusable, labelled region when shown; no tab stop while hidden                                                                    | `weekly-line-chart.test.tsx`, dashboards E2E with axe      |
| A5  | State shown by colour alone on board cards and list rows (overdue)                                                                                                                      | 1.4.1                    | Already handled: an "(Overdue)" text alternative accompanies the red colour                                                        | `95-timezones.spec.ts` asserts the text                    |

## 3. Behaviour verified by tests

- **Keyboard:**
  - The issue list and the inbox are one tab stop each, navigated with J/K and the arrow keys; the database grid moves cell by cell with the arrow keys.
  - Board cards and calendar chips move with Space, then arrows, then Enter, and Escape cancels.
  - The command palette (Mod+K) and the shortcuts dialog (Shift+?) work from the keyboard.
  - Dialogs and menus trap and restore focus (Radix).
  - The page tree opens its context menu with Shift+F10.
- **Focus after actions:**
  - After a delete, focus goes to the next item or the page goes back to the list.
  - After deleting the issue you are viewing, the page shows a loading state and then returns to the team's list.
  - The mobile drawer closes with Escape and returns focus.
- **Announcements:** new comments ("New comment from Ada") and chat messages, saving states and toasts are polite live regions. Form errors are tied to their fields (`Field`, `aria-describedby`, `aria-invalid`).
- **Motion:** `prefers-reduced-motion: reduce` disables animations, transitions and smooth scrolling globally (`globals.css`). Components that scroll programmatically (comments, the collaborative editor) check the preference first.
- **Reflow and zoom:** every main page works at 320 px. Wide tables and boards scroll inside their own regions, never the page.
- **Language and text:** `lang` follows the user's locale (English or Turkish); all user-facing strings are translated (guarded by a test for the shell and app routes). Dates are formatted for the locale and time zone.

## 4. Residual risks

- Screen-reader output was verified through accessible names, roles and live regions in tests,
  not with a human using NVDA/VoiceOver. A manual pass on the editor (Tiptap) and the board
  (drag and drop) is the most valuable follow-up.
- Drag-and-drop has keyboard equivalents everywhere it is used. Pointer-only gestures do not exist.
- Third-party embeds are not supported, so there is no uncontrolled content to audit.
