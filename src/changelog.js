// Development history of this app, in the order features actually shipped.
export const changelog = [
  {
    version: '2.14.0',
    summary: 'A passphrase for your data',
    changes: [
      'Your synced data now opens with a passphrase of its own, and your password only signs you in. Resetting your password can never lock you out of your data again',
      'A new device asks for the passphrase once. After that the PIN and Face ID open Gild every day just like before',
      'Setting the passphrase gives you a recovery key, shown once. If you ever forget the passphrase, the recovery key opens your data and you pick a new one',
      'If you already sync, a card on the Dashboard asks you to set the passphrase. Your data and its key stay exactly as they are',
      'Settings has Change passphrase and Make a new recovery key under Account and sync. Both ask for your PIN or Face ID first'
    ]
  },
  {
    version: '2.13.2',
    summary: 'Two fixes for signing in on the website',
    changes: [
      'Signing in on the website from a phone could make every amount 100 times too big. Amounts now stay as they are',
      'Not now on the upload step signs you out and keeps the data on this browser, as the step says. Before, it cleared it'
    ]
  },
  {
    version: '2.13.1',
    summary: 'Swipe back in setup and Forgot PIN',
    changes: [
      'A swipe from the left edge now goes back in setup and on the Forgot PIN steps, the same as their Back or Cancel button, like it already did everywhere else'
    ]
  },
  {
    version: '2.13.0',
    summary: 'More from your own figures',
    changes: [
      'The Dashboard shows a card when a subscription goes up in price or a new repeat charge turns up. See it opens it on Subscriptions and Got it clears the card',
      'The bills still to pay in the next 7 days are listed under the totals on the Dashboard',
      'An open subscription row links to the page where you can cancel it, for the big services Gild knows',
      'Balances shows your net worth at the end of each pay period. Owed to you is not counted',
      'The Dashboard lists the top 5 shops this period and how each changed since last period',
      'A debt goal says when the debt will be paid off at the payday amount. A debt without a goal says it too once it has 3 payments'
    ]
  },
  {
    version: '2.12.1',
    summary: 'Home bills stay off your trips',
    changes: [
      'Each spending category has a Never trip spending switch in Settings under Categories. Rent, Utilities, Streaming, Credit Card and Health start with it on',
      'Payments in those categories never count on a trip and never go to Itinerate. Trips that already had them are sent again without them'
    ]
  },
  {
    version: '2.12.0',
    summary: 'A smoother app everywhere',
    changes: [
      'Questions like Discard your changes or Sign out now open in a Gild box that matches the app. Cancel is always the button on the left',
      'Forms only ask before closing when you actually changed something. When they close they fade away the way they opened',
      'Every Settings field saves on its own and shows Saved. Pay day and the account balance no longer have a Save button',
      'Saving without an amount points at the amount field and says what to fix',
      'The balance prompt on the Dashboard has Not now, and the Add to Home Screen tip is a card you can close',
      'Back to today shows on the desktop period row too. Bills tiles show how many bills each total covers',
      'Apple Pay payments show when they were made under the shop name, and a foreign one shows its amount in euros',
      'A charge you remove from Bills stays gone, a typed exchange rate is the one that saves, and an import that fails says so',
      'Toasts and dialogs on desktop sit in the middle of the page beside the sidebar, and every screen keeps one filled gold button'
    ]
  },
  {
    version: '2.11.0',
    summary: 'Delete your account from the app',
    changes: [
      'Account and sync has a Delete my account link under Sign out. It asks for your password again, and your code too when two step sign in is on',
      'Deleting removes your account and its encrypted copy on the server for good. The phone keeps its own copy and the website forgets everything'
    ]
  },
  {
    version: '2.10.1',
    summary: 'No blur behind desktop dialogs',
    changes: ['The dimmed background behind a desktop dialog no longer blurs the page under it']
  },
  {
    version: '2.10.0',
    summary: 'Easier to use everywhere',
    changes: [
      'A round gold button on the Dashboard and Activity adds a transaction from wherever you are on the page',
      'Phone forms keep Cancel and Save together in one bar at the bottom of the screen',
      'Dashboard, Bills and Activity share one period row, and Back to today brings you home from an older period',
      'Each screen shows its name in the top bar. An account on the Dashboard is listed once and tapping it shows its sum',
      'Everything you can tap reacts when pressed. The chosen category has a gold border and a tick',
      'Activity rows open with a tap and lose the bin. Deleting from the open payment still offers Undo, and several deletes undo together',
      'A dismissed Apple Pay payment can be undone, and its button is bigger',
      'Settings say Saved when a limit, an account or pay day saves. Reminders use switches, and changing your password has Cancel',
      'A debt goal counts progress from the highest the debt has been since the goal was set',
      'Errors scroll into view, Settings pages open at the top, a new setup starts in your own language and the small labels are a size bigger'
    ]
  },
  {
    version: '2.9.1',
    summary: 'Plainer wording',
    changes: [
      'Labels, notes and messages across Gild now read as plain sentences in every language',
      'The release notes in this list were rewritten the same way'
    ]
  },
  {
    version: '2.9.0',
    summary: 'Trip spending goes to Itinerate',
    changes: [
      "A payment dated during a trip from Itinerate is on that trip. A Trip field in Add transaction can take it off or pick between two trips on the same dates",
      "Activity shows the trip beside each payment on one, and any payment kept off Itinerate has a lock",
      "The trip screen has Spent on the trip once it starts: the total, the local currency, a day average and each category",
      "Settings → Itinerate can send trip spending to Itinerate with its own sending key. Only the date, the amount, the currency and the category go. The note never goes, and any payment can be kept off Itinerate",
      'Tripsy is now called Itinerate everywhere in Gild. The link and both keys work as before'
    ]
  },
  {
    version: '2.8.0',
    summary: 'A safer lock, a backup for two step sign in, and widgets',
    changes: [
      "After 5 wrong PINs the lock screen waits 5 minutes before you can try again. After that it waits 15 minutes and then an hour. Face ID and Forgot PIN still work while it waits",
      'Lock again in Security: every time you come back (with 10 seconds of grace), after 1 minute or after 5 minutes. Every time is the new default, and locking again keeps your place in the app',
      'Setting up two step sign in asks you to copy and save the key too, so a new phone can get the same codes. You can add a second authenticator, and a code from any of them works',
      'A wrong PIN turns the dots coral and shakes them, and on the iPhone each number gives a light tap',
      'Cinzel and Hanken Grotesk now come with Gild, so they show with no signal and nothing loads from Google',
      "Home Screen and Lock Screen widgets show what's left this pay period, and a switch hides the figures while the phone is locked. They turn on once the iPhone app can be signed for them"
    ]
  },
  {
    version: '2.7.0',
    summary: 'Forgot PIN, two step sign in and a new opening',
    changes: [
      'Forgot PIN on the lock screen: sign in to your Gild account again with your password, and the code from your authenticator app if two step sign in is on, then pick a new PIN',
      'Two step sign in in Security: scan a QR code with an authenticator app, and signing in to your Gild account then asks for its 6 number code too',
      "A new PIN is exactly 6 numbers and shows 6 dots so it's clear how many to type. A PIN set before still works with its own number of dots",
      "Opening Gild starts from the gold diamond, winds a watch ring in around it and settles GILD underneath, then eases into your dashboard. It takes about a second longer than before, and with Reduce Motion it's just a fade",
      "On a device with no Gild account, Forgot PIN offers to clear Gild on that device once you confirm a second time"
    ]
  },
  {
    version: '2.6.1',
    summary: 'A clearer PIN',
    changes: [
      "The passcode is now called a PIN, and it's 4 to 8 numbers only. Letters and anything else typed or pasted are dropped",
      "Each PIN field is a row of dots that fill in gold as you type. It starts with four and adds one for each number past four, and New PIN says \"4 to 8 numbers\" under it",
      'The lock screen uses the same dots under "Enter your PIN" and opens as soon as the right PIN is typed. Face ID still comes up first when it\'s on',
      'A passcode set before with letters in it still works, and can be changed to a PIN from Security'
    ]
  },
  {
    version: '2.6.0',
    summary: 'Other currencies, splits, shop rules and Face ID',
    changes: [
      "A payment can be in another currency such as reais in Brazil. Gild gets that day's rate, saves the euro figure and keeps what you paid next to it. The rate can be typed in by hand, and a bank statement later puts in the bank's own figure",
      "A payment can be split across categories. One shop might be half food and half household",
      'Log again repeats a payment for today in one tap',
      'Bills shows repeat charges that aren\'t bills yet, and adds one as a bill already paid for this month',
      'Shop rules in Settings: when a payment\'s name has these words, Gild files it under that category. Changing a payment\'s category offers to make one',
      'Data & backup can save any pay period as a spreadsheet',
      'When a new pay period starts, a review of the last one shows what came in, what went out, how the budgets did and the biggest spends',
      "The iPhone app can unlock with Face ID, and the passcode is still there if Face ID doesn't work",
      'On a desktop with Insights closed, the trend chart stays a normal height with each period\'s figures under it, and dialogs no longer slide under the sidebar on a smaller window',
      'Small tags are easier to read'
    ]
  },
  {
    version: '2.5.0',
    summary: 'Bills that change, renamed categories and Log expense',
    changes: [
      'A bill can be set to "The amount changes each time". Mark paid then asks what you actually paid, and the bill shows it with how far it was from the usual amount',
      'A paid bill can be corrected afterwards: open it and change what was paid this period. A savings transfer moves its Balances card by the new figure',
      'Overdue sits on the date line, so a long bill name keeps its own line',
      "Categories can be renamed and given a new icon from Settings, and they keep their transactions, budget and links",
      'Log expense in GILD works from Siri, the Action Button and Shortcuts. It asks how much and what for, and waits on the dashboard to be checked like Apple Pay',
      'In a browser, back from a Settings screen returns to the Settings list'
    ]
  },
  {
    version: '2.4.0',
    summary: 'Encrypted sync, a desktop layout and a full UI pass',
    changes: [
      'Sign in to keep the phone and the website on the same data. Everything is encrypted on the device before it leaves, so the copy in your account can only be unlocked by you',
      'On a laptop or desktop screen Gild now has its own layout: a fixed sidebar, the Dashboard in two columns, Activity and Bills as tables, Balances as cards, and forms as dialogs over the screen. Phones keep the layout they had',
      'Money fields read either decimal mark, so 12,50 saves as twelve fifty and not 1250',
      'Cancel, Escape and the back button ask before throwing away something you typed, and Enter saves',
      'Activity keeps its search, filters and place in the list when you come back from editing, and search matches categories and amounts as well as notes',
      'Bills are listed in date order within the pay period, and an unpaid bill whose date has passed is marked Overdue',
      'Buttons, fields and dropdowns use the Gild font, every checkbox looks the same, and buttons are at least 44px tall so they are easier to hit',
      'The menu slides back out when it closes, toasts slide up and away, and forms rise into place. All of it switches off with Reduce Motion',
      'The undo bar shows the amount the way the rest of the app does, a long note ends in "…" instead of running across the row, and very large figures on the dial get a size smaller so they fit',
      'The passcode asks again after a minute away from the app'
    ]
  },
  {
    version: '2.3.0',
    summary: 'Free until payday, and refunds that come off their category',
    changes: [
      'The dial now shows what is free until payday: what is in your spending accounts and cash, less the bills and transfers still due. Money kept from before payday counts, so saving no longer looks like spending',
      'Each account has a role (spending, savings pot or card), and a bank balance older than three days gets a prompt above the dial',
      'A refund or someone paying their share under a spending category now comes off that category instead of counting as income',
      'Revolut PDF statements can be imported, and statement imports set the account balance from the closing figure',
      'Two payments of the same amount at different shops are no longer taken for one, and a bill ticked as paid a few days late matches the bank row instead of being imported again'
    ]
  },
  {
    version: '2.2.0',
    summary: 'The iPhone app, safe to spend, goals and statement import',
    changes: [
      "Gild is an iPhone app now. Your data is kept in the app's own storage so iOS can't clear it, backups are saved to Files and reminders come as phone notifications",
      "Safe to spend puts today's allowance on the dial. It's worked out from your income, the bills due, the money set aside and your spending",
      "Savings goals and pay off goals for debts show as rings on the Dashboard",
      "A Subscriptions screen finds repeat charges in your transactions. It shows monthly and yearly totals and flags any that are late or have stopped",
      "Limits warn you at 80% and when you go over. A payday plan puts income, bills, money set aside and limits on one screen, and a limit can be set for just one pay period",
      'Import statements from Bank of Ireland, Revolut and Avant. Rows already in Gild are skipped, shops are filed like last time, bills are marked paid, and the bank\'s balance is checked before anything is added',
      'Apple Pay payments can come in through a Shortcuts automation and wait on the Dashboard until you check them',
      "Card spending is counted once and not again when the bill that pays the card off comes round"
    ]
  },
  {
    version: '2.1.0',
    summary: 'New look, calmer and more honest dashboard, and a slide-out menu',
    changes: [
      "Balances are now tracked per account. The current account, Revolut and Revolut Savings each keep their own figure and reconcile against their own statement, because one combined number across two banks could never match either. Pick the account when you add a transaction, and for a move between your own accounts pick where it went",
      "A top up from the current account to Revolut now takes the money out of one and puts it into the other from a single entry, so neither account is ever out by the amount you moved",
      'Fixed reconciling against your bank leaving the balance off by whatever you had already logged that day. It now lands exactly on the figure you enter',
      "The dashboard now breaks down income as well as spending. Under Insights there are two dials, one for where the money went and one for where it came from. They read the same way, so you can see at a glance that a month was carried by wages rather than by a repayment landing",
      "Any category can now be kept out of spending totals with a tick box. Its transactions still show in Activity exactly as before. They just stop counting toward Spent, Income, the budget figure, the category breakdown and the trend chart. It's on for Transfers, so topping up Revolut no longer reads as spending. You can also use it for reimbursements, expenses someone pays back and anything else that isn't really yours to spend",
      'A category can now be linked to a debt account, so expenses filed under it pay that debt down by themselves. Set it once in Settings → Categories (only debt accounts can be linked), and from then on logging, say, the monthly instalment on a TV payment plan brings the balance down without a second trip to Balances. A short confirmation tells you what changed, and deleting or editing the transaction puts the balance back',
      "Bills can be edited. Tap a bill to change its name, amount, due day or category, the same way you tap a transaction to edit it. Payment history is kept, and a period you already marked paid is left exactly as it was. Only the next payment uses the new figure",
      'Fixed Undo after deleting a transaction restoring it twice over',
      "Filing a transaction under a transfer category now marks it as a transfer automatically, and those categories no longer appear in the spending breakdown. A category that means \"this is not spending\" can never show a spend figure",
      "Transactions can now be marked as a transfer when money moves between your own accounts. Topping up Revolut from your current account and putting money into a savings pot are both transfers. Transfers show in Activity with a \"transfer\" tag so your records stay complete and reconcile against a bank statement, but they are never counted as spending or income. Without this, importing bank data counts the same money twice: your current account shows the top up leaving and Revolut shows the purchase that money paid for",
      "There's a new optional cash balance. Tell the app what your account said on a given date and it keeps a running figure from every transaction you log after that. Because it's only as good as your logging, there's a Reconcile step where you enter what your bank actually says, see exactly how much is unaccounted for and set the true figure again. It's off by default, and switching it off changes nothing else",
      "A whole new look with a watch dial face in black and gold. The pay period reads as a power reserve of day ticks, and your top budgets show as small dials",
      'Pay day can now follow a weekday rule: a fixed day of the month, the last chosen weekday (e.g. the last Friday), or the last working day of the month',
      "The diamond app icon is back and redrawn in gold line work to match the new look, and the launch screens match it too",
      'Scanning is now much better at reading receipts: it recognises well-known shops by name (Tesco, Lidl, Circle K, Boots and many more) and files them correctly, picks the real total instead of the biggest number on the page, understands thousands separators, uses the date printed on the receipt, and no longer mistakes loyalty-card marketing text for the shop name',
      "Scanning also learns your own filing habits. It only does that when there is real evidence, so it won't guess wildly",
      "Photos of receipts are now cleaned up before reading. They're turned grey with the contrast stretched and small images are enlarged, which makes a big difference on coloured thermal paper, glare and faint print. If a first read finds no figures at all, it tries again reading the page as a single column",
      "The app now remembers which category you file each shop under. Correct it once and the next receipt from that shop is already right and marked \"remembered\"",
      'A receipt that was read poorly is now flagged as unclear instead of quietly presenting shaky figures',
      'Receipt reading was tested against 120 simulated photos (skewed, blurred, faded, coloured paper, glare, noise, low resolution, heavy compression) plus 20 real receipt photographs from several countries, and the failures that testing exposed were fixed: the shop name is no longer taken from a slogan ("everyday low prices"), a column header, an address, or an item line, and dates printed on older receipts are now accepted',
      'You can jump straight to Scan from the Add transaction screen',
      'The Add bill screen now matches the Add transaction screen: the amount is set in large figures, the category is picked from tappable chips instead of a dropdown, and errors clear as you fix them',
      'The app now installs to your home screen as "GILD" rather than "Finance Tracker"',
      'Backups are tagged with the correct app version again, and the last two English-only button labels are translated',
      "Version history is now a list you can tap open instead of every release printed out in full",
      'Balances accounts now separate money moving from a simple balance reading. "Log payment" on a debt takes the amount paid, brings the balance down and records an expense; "Add to savings" takes the amount added, puts the balance up and records an expense; "Log repayment" on money owed to you takes the amount repaid, brings it down and records income. "Update balance" is still there for when you just want to enter the new figure (a card balance rises from new spending too), and that never creates a transaction',
      "Each of those movements lets you pick the category it lands in. It starts with a sensible one (an account called \"Car loan\" finds the matching category and savings start on Savings), and you can untick logging the transaction if you already entered it by hand",
      'Fixed the backup preview showing English text in other languages, and no longer says a file will be "converted automatically" while also saying it contains no usable data',
      "When someone pays you back, you can now mark that income as a repayment against an \"owed to you\" account. The money is logged and what they still owe comes down in one step, and you see a preview of the new balance before you save",
      'Scan several receipts at once: pick as many screenshots as you like, review them all in one list, drop any you do not want, and save them together. Likely duplicates of things you already have are flagged',
      'The dashboard now leads with how much is left to spend this pay period and how many days it has to last, instead of a "% of budget used" figure that could read over 100% just because a big unbudgeted expense like rent had landed',
      'A pace bar shows how fast money is going against how far through the period you are, so overspending is visible before the period ends',
      'Consistent colours throughout: mint always means money in, apricot money out, and the alert colour is reserved for genuinely over-budget',
      "Navigation lives in a slide out menu behind the top left button, so every screen is one tap away",
      'The trend chart and category breakdown now live under an "Insights" section, and categories with no activity are tucked behind a "Show unused" toggle, so the first thing you see stays glanceable',
      'Amounts and month names now follow your chosen language properly (correct thousands separators and localised months), and month-over-month figures are shown plainly rather than as an alarming percentage'
    ]
  },
  {
    version: '2.0.0',
    summary: 'Data integrity hardening and weekend-aware pay periods',
    changes: [
      "Money is now stored as whole cents internally instead of decimal floats, which prevents rounding drift when summing many transactions",
      "Deleting a category now archives it instead of erasing it. Old transactions keep showing its name and icon correctly, and it can be restored",
      'Deleting a transaction now shows an "Undo" toast for a few seconds instead of a confirmation prompt',
      'Backups are now tagged with a schema version, export date, and app version',
      'Restoring a backup shows a preview of what it contains before anything is replaced, and automatically downloads a safety copy of current data first',
      'Bulk transaction import now flags likely duplicates (same date, amount, and note) so they can be skipped or deliberately kept',
      "A pay day that falls on a weekend is now treated as landing on the nearest working day before it, which matches how salary payments actually settle"
    ]
  },
  {
    version: '1.6.0',
    summary: 'First-run setup and gesture navigation',
    changes: [
      'A first-run setup wizard now walks new installs through language, currency, pay day, which categories to keep, and an optional first income entry',
      'Swipe left or right on the dashboard to move between periods',
      'Tap a bar in the trend chart to jump straight to that period',
      "Added a proper edge swipe back gesture to return to the previous screen. It also steps back one level inside Settings",
      'The trend chart now shows income and spending as separate bars over the last 3 months instead of one 6-month expense-only bar',
      'Fixed a duplicated category filter indicator on the Activity screen'
    ]
  },
  {
    version: '1.5.0',
    summary: 'Pay periods instead of calendar months',
    changes: [
      'Added a configurable pay day in Settings. The whole app now reorganizes around a real salary cycle (e.g. the 19th to the 18th) instead of the 1st to the end of the calendar month',
      'Bills correctly account for a due day that falls on the other side of payday within a period'
    ]
  },
  {
    version: '1.4.0',
    summary: 'Visual fixes and a new app icon',
    changes: [
      "A new diamond app icon replaces the original gold monogram",
      'Added an "Add to Home Screen" reminder for anyone opening the app in a browser instead of the installed version',
      'Fixed the budget gauge freezing at 100%. It now shows the real number and turns red when over budget',
      'Fixed input fields zooming in unexpectedly on iOS by correcting their font size',
      'Restored the category breakdown donut chart, which had been dropped by mistake during an earlier rewrite',
      'Choosing "Import transactions now" during setup now goes straight to the import screen instead of the general Settings menu',
      'Added a guard screen with a QR code for anyone opening the app on a desktop browser instead of a phone'
    ]
  },
  {
    version: '1.3.0',
    summary: 'Search, security, and smarter budgeting',
    changes: [
      'Added search by note across all transactions',
      'Added an optional passcode lock',
      'Categories can now roll over unused budget into the next month',
      "The dashboard now shows a spending trend against last month for each category and a 6 month chart",
      'Fixed bills due near the end of the month breaking in shorter months like February',
      'Prepared the project for automatic deploys from GitHub'
    ]
  },
  {
    version: '1.2.0',
    summary: 'Languages, reorganized settings, and refined scanning',
    changes: [
      'Added French, Brazilian Portuguese, Italian, and Spanish',
      'Settings reorganized into a proper menu of sub-screens instead of one long scroll',
      'Tapping a category on the dashboard now jumps to a filtered, pre-scoped view of its transactions',
      'The screenshot scanner now prefers a line that says "total" for the amount, filters out receipt boilerplate when guessing the merchant, and shows the raw recognized text for transparency',
      'General spacing and margin fixes across several screens'
    ]
  },
  {
    version: '1.1.0',
    summary: 'Recurring bills and a cleaner nav bar',
    changes: [
      'Replaced the bottom tab bar with a floating hamburger menu',
      "Bills now genuinely repeat. Each one has a due day every month and its paid status is tracked per month instead of being a one off entry",
      'Added a third Balances account type for money other people owe you',
      'Fixed a same-day balance update sorting bug that could show the wrong figure as the latest value',
      'Fixed the date input field rendering as an odd oversized pill on iOS'
    ]
  },
  {
    version: '1.0.0',
    summary: 'Real screenshot recognition, bug fixes, and a self-hosted icon font',
    changes: [
      "Screenshot scanning now reads real text on your device with tesseract.js instead of a placeholder result",
      'Fixed the month-forward navigation bug caused by a timezone edge case',
      "Bill payments can now be undone, and that removes the linked transaction too",
      'Transactions can be deleted directly from the Activity list',
      'Icon font is now self-hosted instead of pulled from an external CDN'
    ]
  },
  {
    version: '0.9.0',
    summary: 'Liquid glass redesign',
    changes: [
      'Full glassmorphic UI: blurred background color, frosted cards, glossy gold buttons',
      'Reduced blur layers for better performance on real devices'
    ]
  },
  {
    version: '0.8.0',
    summary: 'Budgeting flexibility and account settings',
    changes: [
      'Category budgets became optional instead of fixed monthly caps',
      'Added currency selection (EUR, USD, GBP)',
      'Added and removed categories from Settings',
      'Split categories into separate income and expense lists',
      'Added edit and delete for existing transactions',
      'Added data export and import for backup',
      'Added a Balances tab for tracking debts and savings pots over time',
      'Added month navigation on the dashboard'
    ]
  },
  {
    version: '0.7.0',
    summary: 'Gild rebrand',
    changes: [
      'Renamed the app to Gild with a custom gold monogram icon',
      'Categories rebuilt to match the real household budget spreadsheet'
    ]
  },
  {
    version: '0.6.0',
    summary: 'A dark redesign with gold accents',
    changes: [
      'Replaced the flat dashboard with a circular progress gauge',
      'Introduced the dark charcoal and gold visual identity'
    ]
  },
  {
    version: '0.5.0',
    summary: 'Deployed as an installable app',
    changes: [
      'Added a web app manifest and home screen icons',
      'Deployed to Netlify as a home-screen installable PWA',
      'Generated the native iOS project folder for Capacitor'
    ]
  },
  {
    version: '0.1.0',
    summary: 'First working version',
    changes: [
      'Dashboard, add transaction, activity list, bills, and screenshot scan screens',
      "Data is stored locally on the device, and no account or server is needed"
    ]
  }
]
