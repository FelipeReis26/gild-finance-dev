# Gild

A private pay-period budget tracker. Data lives on the device, with optional end-to-end encrypted sync through Felipe's personal Supabase so the website and the phone show the same data. No bank connection. It runs as a web app on Vercel and as an iPhone app (Capacitor) that carries its own copy of the web build. Pay periods start on the payday (the 19th by default, moved back off weekends), not on the 1st.

## Accounts

**Personal.** GitHub `FelipeReis26/gild-finance-dev`. **The repo is public**, so commits, tests and messages never hold real figures, balances, account or card numbers, or the names of real people or shops. Tests use made-up data.

- Local git identity: `Felipe Reis <78143596+FelipeReis26@users.noreply.github.com>`. Check `git config user.email` before every commit; the machine's global identity is the work one.
- Pushes go through the repo's deploy key: ssh alias `github-gild`, key `~/.ssh/gild_deploy`, push URL `git@github-gild:FelipeReis26/gild-finance-dev.git`. Never use the work `gh` login here, and never `gh auth login` / `switch`.
- PRs use a fine-grained token from the Keychain, passed per command: `GH_TOKEN="$(security find-generic-password -a FelipeReis26 -s gild-github-pat -w)" gh pr create --repo FelipeReis26/gild-finance-dev ...`. Never print it.
- Sync is Felipe's personal Supabase (project `gild`). Only the Project URL and the publishable key go in the app, in `src/cloud/config.js` so every build has them (env `VITE_SUPABASE_URL` / `VITE_SUPABASE_KEY` can override). Both are public by design. Never the secret or service role key.
- Hosting is Felipe's personal Vercel. `netlify.toml` and `codemagic.yaml` are left over from earlier setups.

## Branches and the commit routine

- Work happens on `dev`, pushed straight to it. Each push builds a login-protected Vercel preview.
- `main` is the live site (gildfinance.vercel.app). It changes only through a PR from `dev`, and only when Felipe says "merge", after the preview deploy succeeded and `npm test` passes.
- No commits while still iterating. When Felipe says "commit it": commit, push to `dev`, and reinstall the same build on his iPhone so the phone matches `dev` (below). If the phone can't be reached, say the phone is behind.

## Running it

- `npm run dev` for the web app. The preview config is `.claude/launch.json` (`gild-dev`, port 5180).
- `npm test` runs every suite in `tests/` (plain Node, no framework). Add new suites to the `test` script.
- `npm run build` must pass before any push: `dev` and `main` both deploy from it.

## iPhone app

- Capacitor 8, signed with a free Apple personal team, so a build expires after 7 days. Bundle id `com.felipe.financetracker`.
- Install routine:
  1. Copy `Library/gild-data.json` off the phone as a safety copy (`xcrun devicectl device copy from ... --domain-type appDataContainer --domain-identifier com.felipe.financetracker`).
  2. `npm run build && npx cap sync ios`.
  3. In `ios/App`: `xcodebuild -project App.xcodeproj -scheme App -configuration Debug -destination 'id=<phone>' -derivedDataPath build/device -allowProvisioningUpdates build`.
  4. `xcrun devicectl device install app --device <phone> build/device/Build/Products/Debug-iphoneos/App.app`, then launch it.
  5. Copy the data file off again and check the counts match. `xcrun devicectl list devices` gives the phone's id.
- The phone runs an older iOS than the simulators. A fix that works in the simulator is untested on the phone until it has been checked there.
- Native code is in `ios/App/App/AppDelegate.swift`: the PdfText plugin (PDFKit reads statement PDFs; pdf.js legacy is only the browser fallback), `MainViewController` (registers it; `SceneDelegate` uses it as the root), and the "Log Apple Pay in GILD" App Intent, which writes `Library/gild-applepay-inbox.json` for `src/applePay.js` to pick up.
- `ios/App/App/public` and `ios/App/App/capacitor.config.json` are generated. Keep them untracked.

## Data

- Everything is in `localStorage` under `ft_*` keys, money as integer cents. `src/db.js` is the only layer that reads and writes them, and it hands out euros for display.
- In the iPhone app, `src/deviceStore.js` mirrors the `ft_*` keys to `Library/gild-data.json` so iOS can't wipe them. **The phone is the master copy of Felipe's data.** To change real data: copy the file off, change it, copy it back, relaunch with `--terminate-existing`, then copy it off again to check.
- `ft_tripsy_token` is a secret: stored raw, never exported in backups, never printed.
- Real data files live outside the repo, in `~/Desktop/Claude/GILD/Gild-DEV/Extras - Don't upload/`. Never copy them into the repo or the gitignored mock folder.

## Sync

- `src/cloud/`: `crypto.js` (AES-GCM; a random data key wrapped by a PBKDF2 key from the password), `sync.js` (pull then push; per-record for `ft_transactions`, whole values for the other synced keys; newest `client_ts` wins), `remote.js` (Supabase calls), `index.js` (the `cloud` singleton and status), `keystore.js` (data key in IndexedDB).
- The server only holds ciphertext. A forgotten password can't be recovered by anyone: a reset makes a new password, and the next device that still has the key rewraps it. A device with no key and the wrong vault offers "relock with this device's data".
- Device-only keys never sync: passcode, add-to-home banner, Tripsy cache and token, Apple Pay inbox, schema version.
- The website shows the sign-in screen until it's linked. The phone keeps working signed out; sign-in is in Settings → Account and sync.
- `supabase/schema.sql` is the whole server side (tables, RLS, the `gild_push` function). Run it in the SQL editor on a new project.

## Design

Visual or layout changes need a mock that Felipe has seen and picked before they're built. Every text field is at least 16px on mobile, or iOS zooms in on tap. Don't fix that with `maximum-scale`.

## Decisions

- 27 Dec 2026: the phone UI pass, built from the approved board (GILD/mocks/ui-pass, every item). Controls take the page font (family only; each class keeps its size). Phone tap targets are 44px (mini buttons, segments) and chips 40px; `.is-desktop` puts back 40/36/34 from the desktop mock. One gold 20px checkbox for every checkbox, number fields lose their arrows. Stat pills put the label above the figure, on both layouts. `formatMoney` writes a real minus joined to the figure (U+2212 + U+2060), and `parseAmount` reads it back. Phone Bills are in date order within the period, with Overdue, "Was due" and dimmed paid amounts. Motion: `usePresence` keeps the menu and the toasts drawn while they animate out, a phone overlay rises in (moved with `top`, not a transform, so the plan's fixed footer stays put), and all of it honours Reduce Motion. The undo bar has 44px buttons and local money. Activity's transfer tag sits beside the note, and long notes end in "…". The dial figure steps down to 34px past 9 characters and 28px past 12. Empty goal and budget rings draw no arc. The passcode success message is green, the Cancel bar uses the 20px content edges, and the icon picker is a grid of 44px squares. Wording: "Due 1 Jan", the reconcile date and the exact yearly subscription total are written out, the backup note mentions sync, the screen is called "Data & backup", and the changelog gains 2.2.0 to 2.4.0 (APP_VERSION is 2.4.0).
- 26 Dec 2026 (night): desktop layout, built from the approved mock (GILD/mocks/desktop). From 1024px wide (`useDesktop`, which adds `.is-desktop` to the shell) the menu is a fixed 248px sidebar with Add transaction at the bottom, and content sits in a column capped at 1200px (760px for Settings, Subscriptions and Scan). Dashboard has two columns that fill independently (dial, goals and running totals on the left; accounts, budgets, trend and the rings on the right; the rings start open) and categories across the bottom. Activity is a table with every chip visible and a total for what's filtered. Bills has totals across the top, then a table with an Overdue tag. Balances has totals, then a 2-column card grid with a history line, and Add account opens a dialog. Forms open as a centred dialog over the screen (`DeskDialog`), and click outside or Escape cancels. Below 1180px the Dashboard goes half and half and Activity drops the Account column. Phones are unchanged: the desktop pieces are separate branches, and the Dashboard's phone page was checked identical to before.
- 26 Dec 2026 (evening): UX fixes from the same audit. Nothing is pre-picked: Add transaction and Add bill start with no category (it used to be Rent). New bills get `startPeriod`, so they don't show unpaid in earlier periods. The pay plan saves the income typed into it. Picking a language no longer ends onboarding after a reload, and onboarding is translated with Back on the last step. The passcode asks again after 60 s in the background. App.jsx: Activity stays mounted under a form (search and filters kept), forms open at the top and closing one restores the scroll, Cancel/Escape/back ask before throwing away typed input (any `input` event inside the open form marks it), and in a browser each form or screen adds a history entry so the back button works (not on the iPhone app). Enter saves transaction, bill and passcode forms, and a double submit saves once. Activity search also matches category name and amount (src/search.js). Deleting a balance account asks first; a goal with no date says so; Add account has Cancel; statement import warns before filing rows with no category under Other and remembers the account per bank and product (localStorage `gild-import-accounts`, this device only). Tests in tests/uxfixes.test.mjs.
- 26 Dec 2026 (later): data-safety fixes from the UI and functionality audit. Money fields are text fields read by `parseAmount` in i18n.js (either decimal mark, thousands grouping, rounds to cents), because a number field dropped the comma and "12,50" saved as 1250; the balance prompt read "1,205.38" as 1.205. Add/Edit transaction refuses a missing date and sub-cent amounts; `addTransaction`/`updateTransaction` never store an empty date; `inPeriod` returns false for a missing date instead of throwing; JSON import keeps only rows with a real date and amount (`cleanImportRows`); Activity shows a broken-date row under "No date" instead of crashing. A payment logged from a debt card in Balances isn't taken off again by the category link. Unticking a paid bill deletes its payment with Undo (which re-ticks the bill). Tests in tests/datasafety.test.mjs.
- 26 Dec 2026: Gild becomes a hosted app with end-to-end encrypted sync (Supabase, email and password, phone layout first). On a laptop the website shows the "Open on your phone" card (MobileGuard) until someone signs in, with "Continue here anyway"; signed-in and native users skip it. Smoothness pass from profiling: pay-period bounds are cached and compared as ISO strings, sorts compare date strings, money formatters are reused, Activity draws 60 rows at a time with memoised rows, Scan and Settings load on demand, and fonts no longer block the first paint.
- 8 Dec 2026: the dashboard dial now shows "Free until payday": the real balances of spending accounts and cash, less bills and transfers still due this period (`freeUntilPayday` in db.js). Savings pots and cards don't count; an account's role comes from Settings → Accounts, or from the balance a bill tracks into it. The old safe-to-spend figure stays underneath as "This pay vs this period" (green when the pay covers the period), with money paid into savings shown on its own line. A statement import sets the account's balance from its closing figure; a bank balance more than 3 days old gets a "What's in … now?" prompt above the dial.
- 8 Dec 2026: on import, two rows at the same price a few days apart only count as one payment when the bank's shop text matches too (Netflix and Spotify at the same price were being merged). BOI's `P…` foreign card lines and `NEPOSCHG` fee lines are read like the contactless ones. BOI PDF statements still don't import in the app (CSV only).
- 8 Dec 2026: money in under a spending category (a refund, someone's share paid back) comes off that category and off spending, not counted as income. Revolut PDF statements import (in or out read from the running balance). On import, rows that look like moves between own accounts claim their transfer pair first, and a bill ticked as paid late matches the bank's row anywhere in the same pay period.
- 8 Dec 2026: the free signing lapsed on 24 Nov because nobody reinstalled. A scheduled task on the Mac (`gild-phone-reinstall`, Tue and Fri 10:00) now reinstalls from a clean worktree, `~/Desktop/Claude/gild-finance-dev-phone`, detached at origin/dev.
- 18 Nov 2026: safe to spend counts card spending once. A card purchase is spending in its own period; the part of a later card repayment that pays for it comes off what's set aside.
- 18 Nov 2026: work moved onto `dev`, pushed by Claude. Every "commit it" also reinstalls the iPhone app. The `ios-app` branch was merged into `dev` (fast-forward) and deleted.
- 18 Nov 2026: Apple Pay logging through a Shortcuts automation and the App Intent. Payments wait on the dashboard to be confirmed, never logged silently. No App Group needed, because the intent runs in the app's own process.
- 17 Nov 2026: iPhone app, savings and debt goals, subscriptions, warnings and reminders, payday plan, statement import (BOI CSV, Revolut CSV, Avant PDF) and the Tripsy link.
- 8 Oct 2026: balances tracked per account instead of one combined figure.
