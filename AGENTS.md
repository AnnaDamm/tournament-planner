# Local runtime and checks

This project must be usable locally with Docker alone. Do not require users or
contributors to install Node.js, npm, pnpm, or project dependencies on the host.

## Choose the correct Docker command

- `./scripts/start` (macOS/Linux) and `scripts\\start.bat` (Windows) are the
  supported entry points for the local LAN host. They select an isolated Compose
  project, an available port, and the viewer URL before calling Compose.
- The Compose `host` service is a long-running production-like LAN server. Start
  it with `docker compose ... up --build` (normally through the start scripts).
  Do **not** use `docker compose run` or `docker compose exec` to start it.
- Use `docker run --rm <build-image> pnpm ...` for one-off commands such as
  formatting, linting, type checking, and tests. Build `<build-image>` from the
  Dockerfile's `build` stage first; use a worktree-specific image tag when more
  than one checkout may be active.
- `pnpm exec <tool>` means “run a package binary” inside the selected runtime.
  It is not Docker's `exec`. In the Docker-only path it belongs after
  `docker run --rm <build-image> pnpm`.

## Folder layout

- `server/` is the LAN host backend (`server.ts` is the entry point, compiled flat to `dist-server/server.js`); `src/` is the web app, `e2e/` the browser tests, `scripts/` the helper scripts.

## Host-tool safeguards

- Never call host `pnpm`, `npm`, or `node` merely because `pnpm` or
  `node_modules` happens to exist. A usable host path requires both the package
  manager and its matching `node` binary.
- Do not run `pnpm install` on the host to make a check or Git hook work.
  `node_modules` is platform-specific and must not be mounted into a Linux
  check container as a substitute for Linux dependencies.
- Git hooks must fall back to a Docker `build`-stage image followed by
  `docker run --rm`; they must not reference the removed Compose service `app`.
  Keep the fallback independent of `TOURNY_VIEWER_URL`, which is only required
  when starting the LAN host.

## Verification

- After changes to application or server code, validate the production path with
  `docker build --target build ...` (or the equivalent Compose production build).
- Run TypeScript, Oxlint, and Prettier inside the build-stage image when the host
  runtime is unavailable. The existing pre-commit hook implements this fallback;
  preserve that behaviour when editing it.
- Do not work around a failed host hook with `--no-verify` before the equivalent
  Docker checks have succeeded. Report when a host-only check cannot run and use
  the Docker path instead.
- Always run the repository's pre-commit hooks at the end of the task as the
  final quality checks.

## Agent workflow

- Work on every branch/PR in its own Git worktree (for example `../tourny-worktrees/<name>`), so that parallel agents never share a working tree.
- Split larger milestones into work packages with clear file ownership before starting parallel agents. Shared foundations (data model, interfaces, registries, test setup) land first as separate base PRs; feature PRs build on them so no two agents do the same work.
- Choose the model by task:
  - Architecture, planning, code review and improvement suggestions: the most capable model available (currently Opus).
  - Implementation of a planned and scoped work package: a cheaper coding model (currently Sonnet).
  - Trivial mechanical tasks such as lookups or bulk renames: the smallest model (currently Haiku).
- Every PR is reviewed by one review agent using the most capable model, plus the automatic Codex GitHub review (chatgpt-codex-connector), which acts as the independent second reviewer. Codex reviews when a PR is opened; after pushing fixes, request a new Codex review by commenting `@codex review`. Blocking findings are applied by an implementation agent until the review agent approves and Codex reports no remaining sensible findings. If Codex is out of usage, a second review agent using a different model (for example Sonnet) reviews instead.
- A PR may be merged only after the review agent approves the latest state, the Codex review (or its substitute reviewer) has finished on the latest commit with its sensible findings addressed, CI is green and, for UI changes, the change has been tested in the browser.
- Watch for merge conflicts between parallel PRs (especially `CHANGELOG.md`, the documentation page, i18n files and registries); merge in dependency order and rebase the remaining branches.
- Browser tests with an automated browser (for example the Chrome DevTools MCP) must use an isolated browser context per test run and must not touch the owner's existing tabs.
- Automated browser tests must never open visible windows or steal focus from the owner: run the separate debug browser profile headless (for example `--headless=new --remote-debugging-port=…`) and connect to it; window managers ignore background/minimised hints for new windows.
- Podman is an acceptable substitute for Docker in all commands above (for example through a `docker` → `podman` shim).

## End-to-end tests

- Puppeteer tests live in `e2e/**/*.e2e.ts` and use the helpers in `e2e/support/` (host, browser,
  pages, queries, domain steps). Each file calls `useE2eSession()`, which starts its own server
  and browser and fails a test on any page error or `console.error`. Up to four files run in
  parallel workers (`vitest.e2e.config.ts`; `E2E_WORKERS` changes the number), so a file must not depend on another one or on
  fixed ports; the tests inside a file run one after the other.
- Run them with `./scripts/e2e` (builds the `e2e` Docker stage and runs `pnpm test:e2e` with
  `--rm`; arguments go to vitest). Locally the script is gentle on the computer (two workers, two
  CPUs, lowest CPU priority); `E2E_FAST=1 ./scripts/e2e` runs at full speed. Failure screenshots land in `e2e-artifacts/` (gitignored).
- Every new feature or bug fix with a visible UI part gets an end-to-end test that checks the
  visible behaviour (texts, roles, accessible names), not implementation details.
- Query elements by role, accessible name or visible text, never by CSS module class names.
- `openOrganiser` clears the scheduled start of the new tournament (`disableAutoStart`), which
  otherwise starts round 1 at the next full hour and makes tests flaky around hh:00. Pass
  `keepAutoStart: true` only in tests of that feature; never shift the clock instead.
- Minute-long time limits (report time limit, pairing code expiry) may move the organiser page's
  Date forward with `advanceClock`. It moves neither timers nor the host clock, so it cannot test
  expiry on the server. Never use it to dodge the hh:00 auto-start.
- Exception for fixed app delays that cannot be set: `shortenIdleDelay` (`e2e/support/idle.ts`)
  shortens every 10 s timer of a page that is loaded afterwards (idle scroll of the viewers, also
  the toasts). Use it only for such a case, before navigating.
- With rootful Docker the failure screenshots in `e2e-artifacts/` are owned by root.
- Chrome always runs headless inside the container or CI; never open visible browser windows and
  never connect the tests to a browser outside the container.

## Dependencies

- **Dependabot pull requests come first.** Whenever one is open, handle it before any other work: check CI, browser-test
  if the UI can be affected, review as usual, merge.
- **Stay on the latest major versions** of dependencies, tools and base images. Do not park on an old major; plan the
  upgrade, fix what breaks and say so in the changelog if users notice.
- **Cooldown of 2 days against supply-chain attacks.** Never install or bump to a release younger than 2 days. This is
  enforced by `minimumReleaseAge: 2880` in `pnpm-workspace.yaml` and `cooldown.default-days: 2` in
  `.github/dependabot.yml`. Do not weaken either, and do not pin a newer version by hand to get around it.

## Release consistency

- Every new version tag must update `package.json`, the version history on the documentation page, and `CHANGELOG.md` together.
- A tag `vX.Y.Z` must point to a commit whose `package.json` version is exactly `X.Y.Z`.
- Every `CHANGELOG.md` version entry, including `Unreleased`, must categorize changes under `Features` and/or `Bugfixes`; omit a subsection when it has no entries.
- Every documentation version-history entry must mirror its corresponding `CHANGELOG.md` entry with the same `Features` and/or `Bugfixes` subsections; omit a subsection when it has no entries.
- Sort entries within every `Features` and `Bugfixes` subsection by importance, with the most important changes first and the least important changes last; keep the order synchronized between `CHANGELOG.md` and the documentation page.
- Whenever a feature or bug fix changes application or server code, update the current `Unreleased` blocks in both `CHANGELOG.md` and the documentation page unless the change is already covered by an existing entry.
- Documentation-only or repository metadata changes, including `README.md`, Wiki pages, and `AGENTS.md`, do not require entries in `CHANGELOG.md` or the documentation version history.
- Do not create standalone release or version-bump commits; put the version change into the tagged feature or merge commit.

## Accessibility

- Always provide an accessible name for every interactive control.
- Icon-only buttons must have a meaningful `aria-label` and a matching `title` tooltip.
- Mark decorative icons with `aria-hidden="true"` and associate form controls with visible labels.
- Preserve keyboard access, focus states, semantic HTML, and live-region announcements when changing UI behaviour.

## Browser support

- Target Baseline "widely available" features (the default build target of Vite).
- Newer features need feature detection and a lean fallback, as done for `closedby` on dialogs and for `light-dark()` in `src/styles/tokens.css`.
- Known exception: the Popover API is used without a polyfill.

## Readability

- Always use braces for `if`, `else`, `for` and `while` bodies (`eslint/curly`).
- No nested ternaries (`eslint/no-nested-ternary`). Use early returns, a small named helper, a `switch` or a lookup object. In JSX, compute a variable before the `return`.
- Name intermediate results instead of writing long chained one-liners.
- One responsibility per function; keep functions short.
- No non-null assertions (`!`, `typescript/no-non-null-assertion`, an error); guard or narrow the type instead, or use `expectDefined` (`src/domain/expectDefined.ts`) for a truly guaranteed invariant.
- Prefer early returns over deep nesting.
- Use descriptive names, not abbreviations.
- Comments explain why, not what.
- These limits fail lint (all errors, tests exempt from max-params, max-nested-callbacks and max-lines): at most 200 lines per function (`eslint/max-lines-per-function`), complexity 15 (`eslint/complexity`), nesting depth 3 (`eslint/max-depth`), 5 parameters (`eslint/max-params`; group more into an options object), 3 nested callbacks (`eslint/max-nested-callbacks`) and 300 lines per file without blank lines and comments (`eslint/max-lines`; data-only files such as documentation content and i18n messages are exempt). Split code into small helpers or sibling modules instead of disabling a rule.
