# Changelog

## v5.3.1

### Bugfixes

- Unsaved changes are no longer dropped silently: when the settings page (also those of a stored tournament) or the phase editor of the Rounds page has edits, leaving through the navigation, the header, the "Back" button or the browser's Back button asks "Discard changes?" with "Discard" and "Keep editing"; closing or reloading the tab shows the browser's own warning. "Save" and "Cancel" leave without asking, and nothing is asked right after opening or saving.
- Escape now closes the phase editor like "Cancel" (and asks first when there are edits).
- Leaving the settings with the browser's Back button now returns the keyboard focus to the control that opened them, like the buttons of the page do.
- The documentation of the default points per set now says that badminton uses 15.

## v5.3.0

### Features

- The settings are now a page of their own instead of a narrow panel at the side: they open inside the normal layout with the header and the navigation, in wide cards for General, Schedule and reporting, Sport and scoring, Tie-breakers, Teams (only for team tournaments) and Data (export, import and "Delete all", moved here from the bottom of the panel). On wide screens a list of links on the left jumps to a card, on narrow screens and phones the cards sit in one column below it. "Save" and "Cancel" stay in a bar at the bottom of the window while you scroll, and the page has its own "Back" button as well as the one in the header. Saving, the notice about settings that changed in the meantime and the settings of tournaments that are not open work as before.
- Because the settings are a page, Escape no longer closes them (it still closes the questions that open on top, such as the one about importing a file); "Cancel", "Back" and the settings button in the header leave the page without saving. Opening the page puts the keyboard focus on its heading, and leaving it returns the focus to the control that opened it.

## v5.2.0

### Features

- The phases are now set on the Rounds page instead of the settings: a "Phases" panel at the top lists them, "Edit phases" opens the phase cards (add, remove and move phases, mode, who enters, own match format and tie-breakers) and "Save phases" applies them, "Cancel" discards the edits. Saving works exactly as the settings did before: started phases stay locked, rounds, teams and undo behave the same. The settings page and the settings of a stored tournament no longer show the phases and keep them as they are; only the open tournament has its phases edited, on its Rounds page. Viewers and phones get no edit controls.

## v5.1.1

### Bugfixes

- Badminton now starts with the current standard of 15 points per game (still best of three games) instead of 21 when you choose the sport for a new tournament or switch to it; existing tournaments and backups keep the points they stored.

## v5.1.0

### Features

- Self sign-up by QR code: with the local network server, the Registration page and the large registration view show one QR code and link for the whole tournament, apart from the one-time codes of single players. Players scan it with their phone, type their name (for fixed teams the team name and optionally the members, one per line) and are added to the table like with "Add players", as checked in; the phone is registered at once, and if players may report results it can do so without a second scan (otherwise it says that reporting is switched off). The same rules as for adding by hand apply: names are trimmed, an empty name or one that is taken (ignoring case) is refused, names may have 80 characters, a team 20 members. The new setting "Self sign-up by QR code" is on by default, also for tournaments and backups of earlier versions. Signing up is only possible before the first round has started, and while a bracket or groups can still take participants; afterwards, or when the setting is off, the phone says so in a friendly message. Each phone can sign up 3 people per tournament; that limit only keeps things fair, because the phone chooses its own identifier. The real limits are those of the host: at most 20 attempts per minute per network address, 120 per minute in total, 10 open sign-ups per network address and tournament (an answered sign-up frees its place; against floods of names from one device; phones that share one address, for example behind a gateway, count together while they wait) and 500 sign-ups kept at a time (answered ones count for 5 more minutes). Everybody in the Wi-Fi who has the link can sign up, so switch the setting off when that is not wanted. Names without visible characters, or that differ only by invisible characters, count as empty or as taken. The form is accessible: the team name field switches off the autofill of the browser, an error is linked to the field, and the focus moves to the confirmation after a successful sign-up.
- Confirming sign-ups: the new setting "Confirm sign-ups" (off by default) holds every self sign-up until the organiser decides. The Registration page lists the waiting sign-ups with their name (and members) and the buttons Accept and Decline, headed by a count; the Registration entry of the navigation shows the count too, and screen readers are told when a sign-up arrives. The phone says that it waits for confirmation and keeps asking until the answer comes: the 45 seconds that apply to sign-ups added at once do not count here, the host keeps such a sign-up for an hour (at most 100 wait at the same time, so many waiting sign-ups can occupy these places until you decide or the hour has passed), after that the entry disappears from the list and the phone is told that nobody answered, so the person has to sign up again. A phone that is reloaded while it waits keeps waiting for the same sign-up, and a sign-up you have accepted is not added a second time if it arrives again. How long a sign-up still waits is counted from what the server says, so a wrong clock of your computer does no harm; the phone remembers its waiting sign-up for each tournament. If the phone had given up already when you accept, or the server had answered the sign-up before, the message says so. Accepting adds the person like "Add players" does and registers the phone at once; declining tells the phone in a friendly message. The rules are checked again when you accept (a name taken in the meantime is refused and shown to you), and a sign-up that breaks a rule, such as an empty or taken name, is refused at once without asking you. The waiting list is kept in the browser of the organiser and rebuilt from the host after a reload.
- Late registration: the new setting "Allow late sign-up after the start" (off by default) keeps self sign-up open after the first round has started, but only with the confirmation of the organiser, whatever the setting "Confirm sign-ups" says. An accepted person is added exactly like with "Add players" in a running tournament: in a Swiss phase they join from the next round that is created, with no results yet, they are ranked at the end and can get a bye at once when the number of players is odd, and rounds that are already paired keep their pairings ("Recalculate pairings" of a round that has not started includes the person); a bracket or groups that are already running cannot take anybody, so the phone is told that sign-up is closed, and check-in is over after the start. The phone says that the tournament has started and that the organiser has to confirm.

### Bugfixes

- Participants who are added while a Swiss phase is running (with "Add players", by CSV import or by late self sign-up) are now paired from the next round that is paired: before, they stood in the table but were never given an opponent or a bye, and the round showed an empty place instead.

## v5.0.0

### Features

- Player self-reporting: with the local network server, the new Registration page of the organiser lists every player or team with their registration status and shows a one-time QR code and link, valid while it is shown and at most 10 minutes, with which a phone is registered for them; codes can be renewed and registrations revoked, and deleting a participant or all data, or replacing the tournament by another file, revokes the affected phones for good, also when that is undone. The new setting "Players can report results" (off by default) switches registration on. Scanning the code opens a page for the phone (the code is removed from the address bar at once) that registers it, remembers the registration per tournament in that browser, shows who it is registered as, for which tournament and whether it is connected, explains used or expired codes, another open tournament or switched-off self-reporting, and can unregister the phone again; drawing teams also ends the registrations of the people who are replaced. On the same page the player sees the current and next match (opponent, court, start time) and the own past matches, and enters the result according to the scoring rules of the sport (games with points, game winners, a single score or win/draw/loss), always with the own side first and checked like the organiser's entry; nothing is sent before a second step to check it. The opponent confirms or corrects it (a correction with the same values as the first report counts as a confirmation), a correction is accepted or rejected, and clear texts say whether the phone waits for the opponent, the result counts, the report was discarded or the match is locked and both should go to the organiser. Without a connection the phone keeps the newest entry of a match and sends it again by itself, and gives it up when the match has changed meanwhile. If the organiser’s computer refuses an entry the server had already taken (invalid entry, self-reporting switched off meanwhile, match locked or with a result, opponent’s report changed), the phone stops sending it, tells the player why and what to do next (go to the organiser, or look at the current state and try again); only the newest few refusals (5 per player, 200 in total) are kept in the private part of the tournament, those of a deleted participant are removed, and they never reach viewers or exported files.
- Organiser override for player reports: every match on the rounds page of the organiser shows its report status (reported, corrected, confirmed, conflict, locked) and opens a dialog with the reported values, the history of who did what and when, and buttons to lock or unlock the match and to discard a report. A result typed in by the organiser always counts, also after a confirmation. A conflict (a rejected correction, or an agreed result that could not be stored) is final: it can be neither unlocked nor discarded, the organiser has to check it and enter the result, and removing that result again brings the conflict back. These actions end the undo history, so that undoing an earlier change cannot bring back a lifted lock or a discarded report. The settings also offer an optional "Report time limit (minutes)" next to the switch for player reports.
- Notifications for player reports: a bell in the header of the organiser opens an inbox with the open conflicts, which stay until the result is entered, and the latest confirmations, accepted corrections and overdue reports, each with a jump to the match. New ones also appear as popups (conflicts stay open until closed or handled), a reload does not announce old ones again, and on the tournament computer system notifications can be switched on for the time the window is in the background, shown once even with several tabs. The page on the phone shows a banner when the opponent reported or corrected a result or the player should go to the organiser, counts it in the tab title and vibrates where the browser allows it; phones get no system notifications, so the page has to stay open.
- Time limit for player reports: with a "Report time limit (minutes)", a report or correction that the other side has not answered in time is listed once in the notifications of the organiser as overdue, and the phone of that side shows a reminder. The time counts from when the entry arrived, also after a reload; with several tabs one of them checks, and what could be undone stays undoable.
- Messages to players: the organiser sends a short plain-text message (up to 280 characters, with templates) to a registered phone, from the table of participants, the Registration page or a match, there to both sides. The phone shows it as a dialog, announces it, counts it in the tab title, vibrates where the browser allows it and confirms it with "Read"; while the player is typing, only a notice appears. The organiser sees whether it was read, delivered or the phone is not connected; an offline phone gets it when it reconnects. Messages never reach viewers or exported files, and undoing neither removes nor sends them again.
- Large registration view for a projector or tablet: "Present QR codes" on the Registration page, and on the Rounds page while self-reporting is switched on, opens a full screen view over the current page that shows the name and one large QR code of the chosen participant, never more than one code. It confirms a successful scan, jumps to the next participant without a phone on request or, if switched on, by itself, and cancels a code as soon as it is no longer shown.
- Round time limit: the new optional setting "Round time limit (minutes)" shows a countdown (mm:ss) for the current round, counted from the start of the round, in large type in the presenter and compact in the rounds page of the organiser; when the time is up it shows "Time is up" with the overtime in a steady colour without flashing. Viewers compute the same countdown from the start time with their own clock, the organiser can add 5 minutes per press, and screen readers only get a polite announcement at 5 minutes left, 1 minute left and when the time is up.
- Printable pairing lists and score sheets: the new Print menu in the actions of a round (organiser only) opens a print view of that round without the app layout, on a light background, and starts the print dialog: the pairing list shows time, court, match label or group, both sides and the format in large type, and the score sheets show one sheet per match with court, time, round, group or bracket label, the format (games to win and points per game in the terms of the sport), empty boxes per game for both sides, a winner field and signature lines for both sides and the umpire, two sheets per A4 page with cut lines, and no sheet for matches that already have a result. The print view also works on screen with a Print button and a switch between both views.
- Check-in before the start: the new tournament setting "Check-in before the start" (off by default) shows a check-in toggle per participant on the table page, a counter ("3 of 8 checked in") and buttons to check in everyone or reset, while the tournament has not started. Starting the first round or bracket asks whether to withdraw everyone who is not checked in; the scheduled automatic start withdraws them without asking, unless fewer than two participants would stay (then nobody is withdrawn, and the manual start offers starting with everyone). Brackets are rebuilt and walkovers awarded like for any withdrawal, and the withdrawals and the start can be undone together.
- Rating and seeding by rating: every participant can have an optional rating (Elo, DWZ, LK or any number), entered in the table edit mode or imported from a rating, Elo, DWZ, LK or Wertung column of a CSV file. The new "Seed by rating" button sorts the seeding by rating (unrated participants keep their order at the end), respects the seeding lock and can be undone; the new setting "Rating direction" says whether higher (default) or lower ratings, as for the German LK, are strong. The table shows a Rating column as soon as someone has a rating (also in the CSV export), and the new Rating tie-breaker ranks equal match points by rating, unrated last.
- Swiss phases can plan their number of rounds: the phase settings suggest ceil(log2 N) rounds with a "Use suggestion" button, and with a planned number the phase is complete after its last round (no further "Create round" button, the next phase can start), the rounds, presenter and viewer show "Round x of y", and the number can be raised later but not set below the existing rounds; phases without a planned number stay open-ended as before.
- Side balance for Swiss phases: the new phase setting "Balance sides (e.g. white/black)" (off by default) assigns side A or B per pair after the pairing without changing who plays whom, also in accelerated and Danish phases and in round 1 (alternating by seed): whoever had fewer A matches so far gets A, nobody gets the same side three times in a row if avoidable, otherwise the side alternates from the last round and the participant listed first by the pairing (normally the better ranked) gets A; byes and forfeits (walkovers) do not count. The match history of a participant shows the side and the difference A minus B per round. The optional Dutch/FIDE pairing by score groups is not part of it.
- New tie-breakers for the configurable ranking: head-to-head (a mini-table of the matches among exactly the tied participants, evaluated as a whole group so three-way ties stay consistent), game difference, point difference, number of wins and Sonneborn-Berger (match points of defeated opponents plus half of drawn opponents; a bye adds 0).
- Tie-breaker names follow the sport: the settings of the tournament and of each phase now say set, goal, map, frame or leg difference (and sets, goals, maps, frames or legs won and lost) according to the chosen sport, also before saving and for tournaments that are not open.
- Walkover ("w.o.") results: the new flag button of an open match awards the match to one side, which counts as a win with the minimum winning score of the sport (all games needed to win, for example 21:0 per game; 3:0 goals in football; only a win for sports without scores) and is marked "w.o." in the rounds, the history, the bracket and the presenter; the undo button next to it takes it back. When a participant withdraws, their open matches, also in later rounds and in bracket matches once both sides are known, are awarded to the opponents automatically (switchable in the settings) and taken back when the withdrawal is undone; the winner advances in brackets. Matches of drawn team lineups and matches where both sides withdrew stay open, and an automatic walkover that you take back is not awarded again. In Swiss phases only started rounds are awarded, so planned rounds can still be paired again; in a running tournament, open matches of participants who withdrew earlier are awarded with the next change.
- CSV import and export: the dialog for adding participants reads names from a CSV file or pasted CSV text (columns name and, for fixed teams, members separated by "|"; delimiter semicolon, comma or tab, optional header row in English or German, quoted cells, UTF-16, UTF-8 or Windows-1252) with a preview of the number of entries and warnings for skipped lines, duplicate names and ignored columns (club is not stored; a rating column is imported as the rating) before anything is added, and it respects the lock of running brackets and groups. The table and rounds pages have an Export CSV button that downloads the ranking as shown (with the tie-breaker columns) or all matches (round, phase, group, bracket, match, court, both sides, points of every game, result, walkover and its winner, and byes; the table export is the participant table without separate group tables) as a semicolon-separated UTF-8 file with a byte order mark that Excel opens correctly (scores and results are numbers in their own columns, decimals use a comma in German), with cells that start with =, +, - or @ neutralised against formula injection.
- The settings of every tournament in the tournament list can now be opened and saved with the new settings button of its row, without making it the open tournament: the sport and phase locks follow that tournament, importing and deleting everything are only offered for the open tournament, and a tab that has the tournament open picks up the saved settings.
- Undo for destructive actions: deleting a participant or round, withdrawing, shuffling or reordering participants, recalculating pairings, drawing teams, deleting all data, replacing the tournament by an import and saving settings that regenerate rounds show a message with an Undo button for 10 seconds (it stays while hovered or focused), and the last 20 such changes of the open tournament can be undone with the new Undo button in the header or Ctrl+Z (not while typing in a field) as long as nothing else changed since: any other edit, such as a score or a rename, or a change from another tab ends the history so that no later edit is lost; the history is kept in memory only and also ends when another tournament is opened or the page is reloaded, and viewers cannot undo.

### Bugfixes

- The tournament list updates at once after renaming or deleting a tournament that is not open: it kept showing the old name or the deleted tournament until the page was reloaded.
- Display addresses without a page, such as ?readonly=1&focus=1&rotate=1 on the root address, keep their parameters when they are redirected to the table: before, the large view and the automatic rotation were not switched on, and reloading a read-only tab opened the tournament for editing. The same applies to the addresses of pages that are not available (settings, tournament list, registration and sharing in a read-only tab or for viewers).
- Creating a tournament, opening another one and deleting the open one show their confirmation message in the tournament list; it was never shown.
- The page for sharing the tournament with the address and the QR code for viewers can be opened again: it was only reachable by typing its address and is now in the navigation of the organiser on the local network host. A read-only tab no longer opens it.
- In the header of the organiser on the local network host, narrow screens no longer push buttons out of the window or hide the logo under the search button: below 520 px the buttons move closer together and the documentation moves into the menu, the tournament name is shortened to the room that is left, and below 380 px only the logo (still the link to the table) is shown.
- In the light theme, muted texts (navigation, help and hint texts, dates, table headers, the version in the footer) and the button to delete all data have enough contrast.
- Confirming an input method (e.g. Japanese) with Enter no longer triggers search, renaming, rating changes or adding participants.
- Importing a file in the settings no longer replaces the current tournament without asking: a dialog offers importing it as a new tournament (the default), replacing the current one or cancelling, and the table and rounds pages now show a notice with a link to the settings while round 1 is still waiting to start automatically at the scheduled time.
- In dark mode, native browser controls and scrollbars (check boxes, drop-down lists, file buttons and input fields) are dark too, the player comparison no longer shows white table cells, and the print view stays light, so its headings are readable.
- The settings dialogs of a round and a match show the "fixed number of games" check box with its full label and no horizontal scrollbar.
- In dark mode, hovered icon buttons, the search controls, help, warning and error texts in dialogs, forms and lists (including the "Conflict" button of a match with player reports) are readable, and in the light theme so are the "Reported" and "Corrected" buttons.
- In dark mode, the secondary buttons (such as "Cancel"), the walkover, print and game winner options and the page footer use the colours of the theme and no longer look light and disabled.
- Jumping to a search result highlights it with a pulse again, and the icon of the active view rotation spins again.
- Group tables stay inside their card: they no longer overlap or stick out, and their captions have some space to the edge.
- Dialogs no longer show a scrollbar although their content fits, and the explanation in the match settings and the team member editor keep their distance from the edges.
- The file button for the CSV import looks like the other buttons of the app.
- No scrollbar is shown when the page content fits the window.
- Opening a file such as the web app manifest directly in a browser tab no longer replaces the offline start page of the installed app: only HTML pages of the app are stored as the offline shell.
- A Swiss pairing in a late round of a large field no longer risks freezing the app when no rematch-free pairing exists: the search is now limited and falls back to the pairing with the fewest rematches.
- Deleting a round and changing the sport or scoring rules are now also refused by the app itself, not only hidden in the interface: a round with entered scores (sets, points or an outcome) and the rounds of a bracket or groups can no longer be deleted, and the sport and scoring rules are locked with an explanation once rounds exist that cannot be rebuilt or deleted, and changing them while a generated bracket or groups have no results rebuilds them with the formats of the new sport.
- Unsaved edits in the settings are no longer discarded when the stored settings change in the meantime (for example in another tab, after an import or when the scheduled start passes): your changes are kept, untouched fields take the new values and a notice explains that your changes are applied when you save.
- Damaged or hand-edited tournament files are now checked when importing or loading: unknown round titles, absurd numbers (for example thousands of courts), duplicate participant or phase IDs and malformed standings, places or bracket links are rejected or corrected instead of freezing the app, and an unexpected error on a page shows a recovery screen with JSON export, the tournament list and reload instead of a blank page. Importing a valid file in the tournament list that cannot be stored now says so (full browser storage) instead of reporting a broken file, and exported files of every phase type are covered by import round-trip tests.
- Failed saving (for example a full browser storage, or storage that is blocked or unavailable) is no longer silent: a persistent warning explains that changes are not saved, offers exporting the tournament and links to the tournament list to delete old tournaments, asks for confirmation before you open or create another tournament and lose unsaved changes, and disappears after the next successful save.
- Changing the seeding or adding, deleting or withdrawing participants after the bracket or groups were generated now rebuilds them while no result exists; once a result exists (or the first round started), the seeding and adding participants are locked with an explanation instead of silently having no effect.
- Entering scores stays responsive in large tournaments: results are saved and published after a short typing pause (and immediately when leaving the page), and the ranking is no longer recalculated for every round on each keystroke.
- A score typed just before reloading or closing the page is no longer lost.
- Only the computer running the local network host can control the tournament; other devices on the network can no longer pretend to be the organiser.
- The local network host no longer stops when it receives a malformed request.
- The local network host limits live connections, drops stalled viewers and sends security headers.
- Swiss pairings count results against participants who withdrew later, matching the table.
- Participants who are already part of a round can no longer be deleted (which silently changed the results and ranking of their opponents); withdrawing remains possible.
- The timings of the read-only display match the documentation: the rounds page scrolls to the running match after 10 seconds without interaction (it did after 5 seconds), and in full screen the mouse pointer hides after 5 seconds (it did after 3 seconds).
- With a knock-out, double knock-out, placement or groups phase the table page now also lists the participants with all their controls (seeding order, rename, delete, withdraw, team members) below the phase standings, so participants can be managed before and after the bracket exists.
- In the phase settings, the check boxes for an own format of the final, the semifinals, the quarterfinals or the last rounds of a bracket can be seen and ticked again (they were squeezed to zero width), and "Play a grand final reset" shows its check box next to its label with the explanation below.
- The table tab of a later phase that has not started yet only says so, instead of an empty participant table with "0 registered".
- Renaming a participant to an empty name in the table edit mode keeps the old name instead of leaving a row without a name, and spaces around a new name are removed.
- Sorting the table by position works in both directions, and the position column is announced as sorted ascending in the official order (it said descending before).
- Before the first round starts, the column headers of the table are plain text: the table is the seeding list then, and the headers no longer look sortable or are announced as sorted.
- With "Draw teams once" the table, the add dialog and the members button treat the entries as people until the teams are drawn ("All players", "Add player"), and as teams after the draw; members in imported CSV text are ignored before the draw, and the import preview says why.
- The ranking table, the group tables and the player comparison show decimal numbers in the notation of the language, for example the table points of a draw as "0,5" and half points as "10,5" in German instead of with a decimal point, and a difference that rounds to zero as "0" instead of "-0".
- The names in the placements of a bracket and in the group tables are shown as normal text instead of in the small grey style of the column headings.
- On narrow screens the bye of a round moves below the round title, and a long name no longer makes the page wider than the screen.
- The withdraw button of every table row names the participant for screen readers (for example "Withdraw participant: Anna"), like the delete button.
- Buttons with a visible text no longer read their name twice to screen readers (for example "Done Done") while their tooltip shows on hover or keyboard focus.
- The question before the start names a single participant who is not checked in in correct German ("1 Person ist nicht eingecheckt").
- The seeding order can be changed with the keyboard and on touch devices, and the delete icon in the table has sufficient contrast.
- With two placement phases, the seeding and round format fields in the settings belong to their own phase: their ids were the same in both phases, so labels and screen readers pointed to the fields of the first one.
- In a placement bracket, sides that wait for an earlier match read "Winner of M3" or "Loser of M3" as documented, without the places of that match ("Winner of M3 · 1–4").
- Screen readers name the round lists of a double elimination bracket with their bracket ("Winners bracket Round 1", "Losers bracket Final") instead of the same "Round 1" twice.
- Two unnamed phases of the same mode are told apart by their number ("Swiss system (Phase 2)") in the phase tabs, the "Start next phase" button, the results export and the print view.
- Rounds of a placement bracket are titled "Placement round 1" instead of repeating "Round 1 – Round 1".
- Screen readers name a round without a title "Round 1" instead of "Round 1 –".
- The goal fields of a football match are named "Goals: Anna" for screen readers instead of "Goals 1: Anna".
- With a single phase the table page no longer refers to phase tabs that do not exist (an invalid reference for screen readers).
- Calculating the pairings of a new round reports "Pairings of round 1 calculated" next to its undo button instead of "recalculated".
- Closing the settings (also those of a tournament that is not open) with Escape or a button returns the keyboard focus to the control that opened them instead of dropping it to the page.
- Printing any page no longer shows the header, navigation, footer and skip link of the app, and the printed documentation no longer has the page list beside the text; before, only the table and rounds pages left them out.
- An unknown address of the app shows the table instead of an empty page.
- A long tournament name no longer makes the header of the organiser on the local network host wider than a phone screen: the name is cut off with an ellipsis.
- The file names of exports write umlauts out ("Frühjahrs-Cup" becomes fruehjahrs-cup.json) instead of dropping them (fr-hjahrs-cup.json).
- The German button to delete all data reads "Alles löschen" like its question, instead of "Lösche alles".

## v4.0.0

### Features

- Configure several tournament phases with participant transitions.
- Add the single elimination (knock-out) mode with byes, an optional match for third place, a format per round and placements.
- Add the double elimination mode: losers drop into a losers bracket, everybody is out after two losses, and an optional grand final reset is played only when needed.
- Add the group phase (round robin) with several groups, one or two meetings, a table per group and the best N of every group advancing to the next phase.
- Add the placement bracket mode: every match narrows the final place (1–8 / 9–16, then 1–4, 5–8 …) until every participant has an exact place, with walkovers for odd groups.
- Choose a Swiss variant per phase: accelerated (Baker) or Danish pairing.
- Form teams of several players: enter the members of fixed teams, draw teams once, or draw new partners every round (Swiss phases, ranked per person).
- Choose a sport (volleyball, badminton, football, eSports, snooker, darts) that sets the scoring rules and terminology (sets, goals, maps, frames, legs).
- Allow draws: football scores, a fixed number of games per match, and win/draw points in the table (with draws and table points columns).
- Record matches without sets as win, draw or loss.
- Manage several independent tournaments in one browser: create, switch, rename, export, import and delete them from a new tournament list.
- Configure the tie-breakers of the ranking per tournament and per phase, and add Buchholz, Median Buchholz and opponents' performance.
- Set the match format per round and per match.
- Presenter view: show the current round first (finished rounds below) and return to it on every view switch.
- Store tournaments in a versioned format (v2) with automatic migration of existing data.
- Link the footer version to the version history documentation.

### Bugfixes

- Live viewers on the local network receive tournament updates again when the app is installed or cached (the service worker no longer intercepts the live API).
- Presenter view: show individual game scores as large as the names, let player names use the free table width and fix light table headers in dark mode.
- Hide table and round action controls from print views.
- Count only the games up to and including the deciding game in the table and player history when the games to win of a round are lowered after results were entered.
- Danish Swiss phases no longer offer "Recalculate bye": the Danish bye is fixed by its rule, and the bye reroll of accelerated phases now ranks like the pairing.

## v3.0.0

### Features

- Improve round score progression and bye handling.
- Add print mode.
- Add the player comparison overlay.
- Keep documentation headings visible while scrolling.
- Show the release version in the footer.
- Reduce Redux-driven rendering and enable the React Compiler.
- Move tournament state to Redux.
- Split styling into CSS modules and remove Tailwind.

### Bugfixes

- Scale focus-mode set scores to the available container width and set count.
- Fix round-one pairing and lower-bracket pairing issues.
- Fix bye selection and rerolling after a bye swap.
- Count byes as best-possible wins.
- Fix player positions appearing before a match finishes.
- Stabilize the round layout.
- Refine drag-and-drop accessibility.
- Skip non-droppable controls during keyboard drag-and-drop.
- Keep layout links out of the tab order during keyboard drag-and-drop.
- Restore top-menu focus behavior.
- Improve dark-mode dialog contrast.
- Make byes clickable in the player overlay.
- Fix focus-mode idle scrolling.
- Make tournament menus sticky.
- Update container names and local start/build scripts.

## v2.1.2

### Bugfixes

- Fix time handling between rounds.

## v2.1.1

### Bugfixes

- Improve start-time handling and round-related UX.

## v2.1.0

### Features

- Enhance tournament views and round management.

## v2.0.4

### Bugfixes

- Update dependency automation and formatting configuration.

## v2.0.3

### Bugfixes

- Increase the maximum winning-games setting to 99.

## v2.0.2

### Features

- Improve match scoring, read-only links, service-worker caching, and layouts.

## v2.0.1

### Bugfixes

- Improve interactive control semantics.

## v2.0.0

### Features

- Add the responsive interface, accessibility improvements, sharing, bilingual documentation, search, and storage architecture updates.

## v1.2.2

### Bugfixes

- Improve rerolling existing match scores.

## v1.2.1

### Features

- Enable matches across active rounds.

## v1.2.0

### Bugfixes

- Fix 404 handling, bye logic, and release workflow warnings.

## v1.1.1

### Bugfixes

- Maintenance release.

## v1.1.0

### Features

- Add PWA installation and offline support.

## v1.0.2

### Bugfixes

- Fix the build configuration.

## v1.0.1

### Bugfixes

- Maintenance release.

## v1.0.0

### Features

- Initial release.
