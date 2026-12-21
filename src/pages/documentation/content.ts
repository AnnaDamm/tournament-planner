import type { locale } from '../../i18n'
import { sportsDocs } from './featureDocs/sports'
import { tieBreakersDocs } from './featureDocs/tieBreakers'
import { swissDocs } from './featureDocs/swiss'
import { groupsDocs } from './featureDocs/groups'
import { eliminationDocs } from './featureDocs/elimination'
import { doubleEliminationDocs } from './featureDocs/doubleElimination'
import { placementDocs } from './featureDocs/placement'
import { teamsDocs } from './featureDocs/teams'
import { libraryDocs } from './featureDocs/library'
import { selfReportDocs } from './featureDocs/selfReport'

import type { DocPage } from './types'

export type { DocContent, DocPage } from './types'

const en: DocPage[] = [
  {
    slug: 'getting-started',
    title: 'Getting started',
    summary: 'Set up a tournament, add participants, create rounds, and record results.',
    sections: [
      {
        title: 'Configure the tournament',
        text: [
          'Open Tournament settings using the cog. Set the tournament name, participant type, court count, default games required to win, and default points per set. Changes are applied with Save; Cancel discards the draft.',
        ],
        links: [{ label: 'Open Settings', to: '/settings' }],
      },
      {
        title: 'Add participants',
        items: [
          'Open the table and select Edit.',
          'Select Add, enter one name per line, and confirm.',
          'At least two active participants are required. Duplicate names are allowed but produce a warning.',
          'With "Check-in before the start" switched on in the settings, the table shows a toggle per participant, a counter and "Check in all" / "Reset check-in" until the tournament starts. Starting the first round or bracket then asks whether to withdraw everyone who is not checked in; the scheduled automatic start withdraws them without asking, as long as at least two participants stay.',
          'Ratings: in edit mode the table has a Rating column with a number field per participant (Elo, DWZ, LK or any other number; empty means unrated). The column also shows when any participant has a rating and is part of the CSV export. "Seed by rating" sorts the seeding by rating, best first, with unrated participants keeping their order at the end; it follows the lock of the seeding and can be undone. Whether higher or lower ratings are strong is set with "Rating direction" in the general settings (default: higher is better; choose lower is better for a German LK). The Rating tie-breaker can be added in the tie-breaker settings.',
        ],
        links: [{ label: 'Open Table', to: '/table' }],
      },
      {
        title: 'Create and start a round',
        text: [
          'Open Rounds and select Create round. This creates an empty round without calculating pairings.',
          'Select Calculate pairings to pair the first round from the seeding or a later round by the ranking. With an odd participant count, one participant receives a bye. Before entering scores, you may reroll, swap participants or the bye using drag and drop, and override round settings.',
        ],
        links: [{ label: 'Open Rounds', to: '/rounds' }],
      },
      {
        title: 'Results and later rounds',
        text: [
          'Enter non-negative, unequal scores. The match ends when one side reaches the configured number of wins.',
          'Later rounds may contain <not yet known> positions. Fill further resolves them when earlier results become available. Export JSON backups regularly.',
        ],
      },
    ],
  },
  {
    slug: 'system-overview',
    title: 'How the system works',
    summary: 'The complete flow from pairing and court assignment to ranking positions.',
    sections: [
      {
        title: 'Tournament data and active participants',
        items: [
          'Withdrawn participants are excluded from new pairings but remain visible in the table. Their open matches (also in later rounds, as soon as both sides are known) count as walkovers for the opponents (a win with the minimum winning score, shown as "w.o."); the settings can switch this off. Matches of drawn team lineups and matches where both sides withdrew stay open.',
          'A completed match contributes one win and one loss, the won and lost sets, and the points from complete sets.',
          'Open matches, unknown positions, and matches involving deleted or unknown participants do not contribute to the ranking.',
        ],
      },
      {
        title: 'How the first round is created',
        text: [
          'Creating the first round does not calculate pairings. After Calculate pairings is selected, active participants are split into two halves and paired by matching positions across the halves. Because it is the first round, there are no previous opponents to consider.',
          'With an odd number of active participants, one person receives a bye. Participants with fewer already-counted byes are preferred, and equal bye counts are decided randomly.',
          'The round display uses the ranking calculated from results before that round. For the first round there are no results yet, so the initial ranking is used. New court assignments and pairings follow that order.',
        ],
      },
      {
        title: 'How later rounds are paired',
        items: [
          'Creating a later round only creates an empty round. Pairings and unknown positions are calculated only after Calculate pairings is selected.',
          'The official ranking is calculated from all previous completed results.',
          'Participants whose previous round is finalized are placed into the new round. Positions that are not decided yet are represented by not-yet-known placeholders.',
          'Starting with the first person in ranking order, the system selects the first remaining person they have not played yet. The process repeats until no pair remains.',
          'If a participant has already played every remaining opponent, the first available opponent is used as a fallback. A rematch is then unavoidable.',
          'When unknown positions can be resolved, same-record opponents are preferred, then the next lower win group. Available candidates are selected in official ranking order and rematches are avoided where possible.',
        ],
      },
      {
        title: 'How results become a position',
        items: [
          'A set is counted only when both values are numeric, non-negative, and different.',
          'A match is complete as soon as one side reaches the configured number of wins. Later set rows do not count.',
          "A bye counts as one best-possible win when the following round starts: it receives the round's winning games as won sets and the configured default points for each set, with zero conceded points.",
          'The official position is sorted by: more wins, later last-loss round, more sets won, fewer sets lost, more own points scored, fewer opponent points conceded, then name alphabetically.',
          'A participant without a loss ranks above every participant with a loss when the number of wins is equal. A later last loss is better than an earlier last loss.',
        ],
        links: [{ label: 'Open Table', to: '/table' }],
      },
      {
        title: 'Official position versus table sorting',
        text: [
          'The position number always uses the official criteria above. Table headings can be sorted for a different view, but changing a heading does not change the official position or the pairing logic.',
          'Each round has its own ranking based only on results from previous rounds. The table displays only the latest overall ranking; sorting a table heading does not change the per-round order or the pairing logic.',
        ],
      },
      {
        title: 'How courts and starts are assigned',
        items: [
          'The global court limit and the per-round court limit are applied together.',
          'A match with a partial score has priority over a match without a score. Unknown positions cannot start, and a participant cannot play in two matches at the same time.',
          'An earlier open round blocks later rounds for the affected participants. Later rounds start automatically when their positions are known and a court is available.',
          'Each match stores its court number. Valid existing assignments are preserved; after a match finishes, its court is available for the next ready match.',
          'The first round starts automatically when the first result is entered. A manually started round is also assigned the lowest available courts in the deterministic match order.',
        ],
        links: [{ label: 'Open Rounds', to: '/rounds' }],
      },
      {
        title: 'Round lifecycle at a glance',
        items: [
          'Create an empty round.',
          'Select Calculate pairings to create pairings or placeholders.',
          'Resolve placeholders as earlier results become final.',
          'Start ready matches within the available court capacity.',
          'Enter results; completed matches update the standings and release their courts.',
          'Use the updated official ranking for the next round.',
        ],
      },
    ],
  },
  {
    slug: 'settings',
    title: 'Settings reference',
    summary: 'Ranges, inheritance, and effects of every tournament and round setting.',
    sections: [
      {
        title: 'Tournament name',
        text: [
          'The default is Tourny and the maximum is 80 characters. The name appears in the header, browser title, and export and determines the export filename. An empty name becomes Tourny.',
        ],
        links: [{ label: 'Open Settings', to: '/settings' }],
      },
      {
        title: 'Participant type',
        text: [
          'Players or Teams changes interface wording only. Names, rounds, pairings, and results remain unchanged. Team members can be entered or drawn (see Teams).',
        ],
      },
      {
        title: 'Courts',
        text: [
          'The default and minimum are 1, the maximum is 64. This globally limits concurrent matches. Decimals are rounded down and invalid values become 1.',
          'Each round also has a court limit, and both limits apply. Changing global capacity can start prepared later rounds automatically.',
        ],
      },
      {
        title: 'Default games to win',
        text: [
          'Allowed values are 1 to 99. One is a single-game match, two is best of three, and three is best of five.',
          'The first round uses this default. Later rounds inherit the preceding round. Existing rounds are not changed retroactively.',
        ],
      },
      {
        title: 'Default points per set',
        text: [
          'The default is 21 (15 for badminton) and the minimum is 1. It is used for the synthetic score of counted byes. Changing it updates existing counted byes after Save.',
        ],
      },
      {
        title: 'Per-round settings',
        text: [
          'The cog on a round overrides games to win and courts for that round. It immediately affects score fields, completion, standings, and court assignment.',
        ],
        note: 'Changing games to win after entering results can reopen a match or ignore games after an earlier deciding game.',
      },
      {
        title: 'Round time limit',
        text: [
          'The optional setting "Round time limit (minutes)" is off by default (0). With a limit, the current round shows a countdown that starts when the round starts and counts down mm:ss. When the time is up it shows "Time is up" and the overtime, in a steady colour without flashing.',
          'The organiser can add 5 minutes at a time with the button next to the countdown; the extra minutes are stored per round. With overlapping rounds the countdown shows for the current (earliest running) round. Viewers compute the same countdown from the start time of the round with their own device clock, so their clocks should be set correctly; a viewer clock that runs behind never shows more than the limit.',
        ],
      },
      {
        title: 'Language, theme, and data',
        text: [
          'A browser language beginning with de selects German; all others use English. Theme follows the system. Export JSON backs up, Import JSON adds a file as a new tournament or replaces the open one, and Delete all removes participants, rounds, and results while preserving general settings.',
        ],
      },
    ],
  },
  {
    slug: 'rounds-and-pairings',
    title: 'Rounds and pairings',
    summary: 'Swiss pairing, byes, unknown positions, and concurrent courts.',
    sections: [
      {
        title: 'Swiss pairing',
        text: [
          'Create a round first, then select Calculate pairings. In the first round, active participants are split into two halves and paired by matching positions across the halves. From round two onward, active participants follow the official ranking: each remaining participant is paired with the first person in ranking order they have not played yet.',
          'If no unused opponent remains, the first available opponent is used as a necessary fallback. Rematches can therefore occur when the participant history leaves no alternative.',
        ],
        links: [{ label: 'Open Rounds', to: '/rounds' }],
      },
      {
        title: 'Byes',
        text: [
          'Participants with the fewest already-counted byes are preferred, with random tie-breaking. A bye counts as one best-possible win when the following round starts: all round winning games are won at the configured default points, with zero conceded points.',
        ],
      },
      {
        title: 'Unknown positions',
        text: [
          'Later rounds can contain <not yet known>. Fill further resolves available positions, preferring the same record and then the next-lower win group while avoiding rematches where possible.',
        ],
      },
      {
        title: 'Manual changes',
        items: [
          'Drag participants within the same round to swap them, including the bye.',
          'A match with any score and a completed round are locked.',
          'Reroll and Delete round are available only while the whole round has no score.',
          'Deleting a middle round does not renumber later rounds.',
        ],
      },
      {
        title: 'Printing a round',
        text: [
          'The printer button in the actions of a round (not shown to viewers) opens the Print menu with two views. The pairing list shows time, court, match label or group, both sides and the format of every match in large type and fits one page for typical rounds. The score sheets give every match its own sheet with court, time, round, group or bracket label, the games to win and the points per game in the terms of the sport, empty boxes per game for both sides, a winner field and signature lines for both sides and the umpire; two sheets fit on an A4 page, separated by cut lines; matches that already have a result (entered scores, outcome or walkover) get no sheet. Sports with a single score, such as football, get one box for the goals, and rules without scores only the winner field.',
          'The print view has no app navigation and always uses a light background. It opens the print dialog on its own and can also be used on screen: the Print button prints again, the links switch between both views, and Back returns to the rounds.',
        ],
      },
      {
        title: 'Running matches',
        items: [
          'Global and per-round court limits both apply.',
          'A participant cannot play twice at once.',
          'An earlier open match blocks later matches.',
          'Partially entered matches have priority; unknown positions cannot run.',
          'Later rounds start automatically when a match is ready and capacity is free.',
          'Each running match keeps its assigned court. Completed matches release the court for the next ready match.',
        ],
      },
    ],
  },
  {
    slug: 'results-and-standings',
    title: 'Results and standings',
    summary: 'Valid scores, scoring, table columns, and official tie-breakers.',
    sections: [
      {
        title: 'Valid scores',
        text: [
          'Both values must be numeric, non-negative, and unequal. Decimals are accepted. Sport-specific winning margins and maximum scores are not enforced.',
          'At most 2 × games to win − 1 rows appear. Games after the deciding game are removed or ignored.',
        ],
      },
      {
        title: 'Scoring',
        text: [
          'A completed match records a win, loss, games, and points. A bye records the best possible win, sets, and points when the following round starts. Open matches and matches with unknown or deleted participants do not count.',
        ],
      },
      {
        title: 'Official ranking',
        items: [
          'More wins',
          'Later last loss round; participants without a loss rank above participants with a loss',
          'More sets won',
          'Fewer lost sets',
          'More own points scored',
          'Fewer opponent points conceded',
          'Name alphabetically',
        ],
        note: "This is the default order. In the tournament settings you can change the tie-breakers and add Buchholz, Median Buchholz, opponents' performance, head-to-head, game difference, point difference, number of wins, Sonneborn-Berger and rating (see Tie-breakers).",
      },
      {
        title: 'Sorting',
        text: [
          'Every heading is sortable, but the position number always follows the official criteria. (-n) means n fewer counted results than the maximum. Withdrawn participants remain visible.',
        ],
        links: [{ label: 'Open Table', to: '/table' }],
      },
    ],
  },
  {
    slug: 'data-and-backups',
    title: 'Data and backups',
    summary: 'Local storage, tab synchronization, import, export, and deletion.',
    sections: [
      {
        title: 'Local storage',
        text: [
          'Tourny stores settings, participants, rounds, pairings, times, and results in localStorage. Tabs on the same URL synchronize; devices, browsers, profiles, private windows, production, development, and previews are separate.',
        ],
        note: 'Clearing site data or ending a private session can destroy the tournament. Export regularly.',
      },
      {
        title: 'Read-only tab',
        text: [
          'Select the lock in the toolbar to reopen the current tab as read-only. The tab shows the tournament of this browser and follows the changes made in the live tab, but it cannot change or save tournament data, and the lock cannot be removed afterward. To change something, use the live tab. The read-only tab keeps the lock and the display modes in its address, also after a reload.',
          'Local server viewers are read-only automatically. The lock and documentation controls are hidden in every read-only or viewer tab.',
        ],
      },
      {
        title: 'Read-only display modes',
        items: [
          'The magnifying-glass-plus button enables the large view. It enlarges the typography and controls; on large screens it uses the tablet layout with the navigation drawer and no side margin. The mode is encoded as focus=1 in the URL.',
          'The update spinner enables automatic rotation between the table and rounds every 30 seconds. The mode is encoded as rotate=1 in the URL and can be combined with focus=1.',
          'After 10 seconds without interaction, the read-only rounds view centers the first currently running match. Interacting with the page starts the idle timer again.',
          'With a round time limit, the large view shows the countdown of the current round in big type at the top of the round. Screen readers do not announce every second: a polite message is only spoken at 5 minutes left, 1 minute left and when the time is up.',
          'All simultaneously running rounds are grouped in one highlighted card in the read-only rounds view.',
          'In browser fullscreen, the cursor hides after 5 seconds of inactivity. The header is overlaid without taking screen space and appears when the pointer reaches the top edge; it retracts shortly after the pointer leaves it.',
          'Toolbar icon tooltips appear on hover and keyboard focus. Read-only display URLs can be shared directly, for example ?readonly=1&focus=1&rotate=1.',
        ],
      },
      {
        title: 'JSON export and import',
        text: [
          'Export downloads the complete state (format version 2) named after the tournament and may contain personal data. Import also accepts exports from older versions (format version 1).',
          'Import validates the file and asks whether to import it as a new tournament (the default, the open tournament stays as it is) or to replace the open tournament; it cannot merge. A replacement can be undone with the Undo button or Ctrl+Z as long as nothing else changed. "Import as new" in the tournament list adds a file as an additional tournament without asking. Invalid files leave everything unchanged.',
        ],
      },
      {
        title: 'CSV import and export',
        text: [
          'The dialog for adding participants imports names from a CSV file or from pasted CSV text: tick "Read the text as CSV" (done automatically after choosing a file). The delimiter (semicolon, comma or tab) and an optional header row (name, team, members, club, rating and their German equivalents) are detected; cells may be quoted so that they contain delimiters, quotes and line breaks. Files are read as UTF-16 (with byte order mark), UTF-8, or as Windows-1252 when they are not valid UTF-8.',
          'Required is the name column; without a header the first column is the name. For fixed teams a members column lists the member names separated by "|" or line breaks. A rating column (Rating, Elo, DWZ, LK or Wertung; a decimal comma is accepted) is stored as the rating of the participant; cells without a valid number are imported without a rating and counted in the preview. Club columns are not stored and are listed as ignored. A preview shows how many entries will be added and warns about skipped lines without a name, names that occur twice and names that already exist (they are still added); adding is blocked while a running bracket or groups lock the participant list.',
          'The Export CSV button of the table page downloads the ranking as shown, including the tie-breaker columns, and the button of the rounds page downloads all matches with round, phase, group, bracket, match, court, both sides, the points of A and B for every game in separate number columns, the games won by each side, a walkover flag with its winner, and a row per bye. The table export is the participant table, without separate group tables. Decimal numbers use a comma in the German interface. Files use a semicolon as delimiter and UTF-8 with a byte order mark so that Excel opens them correctly with German settings; for other programs choose the semicolon as delimiter when importing. Cells that start with =, +, - or @ get a leading apostrophe so that spreadsheets do not run them as formulas.',
        ],
      },
      {
        title: 'Delete all',
        text: [
          'After confirmation, participants, rounds, and results are removed. Name, participant type, courts, and the default remain. Only a previous export can restore deleted data.',
        ],
      },
    ],
  },
  {
    slug: 'offline-use',
    title: 'Installation and offline use',
    summary: 'Install Tourny as a PWA and prepare for events without connectivity.',
    sections: [
      {
        title: 'Install',
        text: [
          'Use Install app or Add to Home Screen in a supported browser. Data remains tied to the browser profile and is not synchronized online.',
        ],
      },
      {
        title: 'Prepare',
        items: [
          'Load Tourny completely once while online.',
          'Optionally install it and download a JSON backup.',
          'Disable the network temporarily and verify it opens.',
          'Reload while online to receive updates; local data is normally preserved.',
        ],
      },
    ],
  },
  {
    slug: 'limitations',
    title: 'Limitations and troubleshooting',
    summary: 'Known boundaries of Tourny and what to do when something does not work as expected.',
    sections: [
      {
        title: 'Formats and rules',
        items: [
          'Swiss (standard, accelerated, Danish), groups, single and double elimination and placement brackets can be combined as phases. The Dutch/FIDE pairing by score groups is not included.',
          'Swiss pairing avoids rematches only where possible: when a participant has already played every remaining opponent, a rematch is unavoidable. Danish pairing allows rematches by design.',
          'When groups or a bracket are the first phase, they are rebuilt with the current participants as long as no round has started and no result exists; after that they are fixed and the participant list is locked (including CSV import). With teams drawn once, adding is locked as soon as any round exists. Behind a Swiss phase, participants can still be added, but they do not join the bracket. Pairings of groups and brackets cannot be rerolled or swapped.',
          'Matches in brackets always need a winner and never end in a draw. Draws exist in Swiss and group phases where the sport and the scoring rules allow them.',
          'The sport is locked as soon as any round exists; an unstarted Swiss round has to be deleted first, and only a first-phase bracket or groups that can still be rebuilt follow a new sport. The team mode is locked once a round has started. Drawing new teams every round needs all phases to be Swiss; teams have 2 to 16 people.',
          'Winning margins and maximum scores of a set (for example two points ahead) are not checked. Scores must be non-negative and unequal, unless the scoring allows a draw; the darts leg check is the only sport-specific validation.',
          'Tie-breakers are configurable, but head-to-head is applied only once: if the mini table separates just some of the tied participants, the next tie-breaker decides for the rest, and the name is the last criterion.',
          'Ranges: 1 to 64 courts, 1 to 99 games to win, a tournament name of at most 80 characters, at most 26 groups. Imported files are checked against upper bounds, for example 10,000 participants.',
        ],
      },
      {
        title: 'Data, accounts and backups',
        items: [
          'There are no accounts, roles or cloud database. All data lives in the localStorage of one browser profile. Other devices, browsers, profiles, private windows and other addresses (live version, local host, previews) have their own, separate data.',
          'Tourny does not make backups for you. Export JSON regularly: "Import JSON" in the settings always asks whether to import the file as a new tournament or to replace the active one; it cannot merge. "Import as new" in the tournament list adds a file as an additional tournament.',
          'The storage of a browser is limited. When writing fails, a warning "Your changes are not being saved" appears: export the tournament and delete old tournaments you no longer need.',
          'Undo remembers the last 20 destructive actions (for example deleting, withdrawing, shuffling or reordering participants, rerolling, drawing teams, saving settings, importing). It is kept in memory only, ends with any other change such as a score, and is gone after a reload.',
          'Exports are JSON (a complete backup), CSV (ranking or all matches) and the print view of a round. There is no PDF export of its own, and CSV import only adds participants; results cannot be imported. Exported files contain no registered phones and no messages.',
        ],
      },
      {
        title: 'Live sharing, viewers and phones',
        items: [
          'Live sharing, the QR code for viewers and player reports need the local network server (start script, see the README). With it the organiser has a Share page in the navigation that shows the viewer address and its QR code. The live version in the browser and the installed app are stand-alone and do not synchronise devices.',
          'Only one organiser page exists, at localhost on the tournament computer; it is not reachable from other devices. Viewers are read-only and cannot change anything.',
          'The organiser page must stay open: it publishes every change and repeats the publication every 5 seconds. The server keeps only the latest state in memory and forgets it when it stops; the tournament stays in the browser of the organiser.',
          'The connection in the local network is plain HTTP and not encrypted. Use a password-protected network or your own hotspot. Because of this, viewers and phones cannot install the app or use it offline from that address.',
          'The host serves up to 200 viewers at the same time; further viewers are turned away and try again with a growing delay. A published tournament may be at most 8 MB.',
          'Viewers calculate the round countdown with the clock of their own device, so their clocks should be correct.',
          'Player reports additionally need the phones in the same network, a current browser (Chrome 110, Safari or iOS 16, Firefox 115 or newer) and the open organiser page. Phones get no system notifications, and messages to players have at most 280 characters; the newest 200 are kept.',
        ],
      },
      {
        title: 'Browsers and offline use',
        items: [
          'Tourny targets widely available browser features and uses the Popover API without a polyfill, so use a current version of Chrome, Edge, Firefox or Safari.',
          'Offline use needs one complete load while online. Updates arrive with a reload while online; the data stays in the browser.',
          'The live data of the local host is never cached: without a connection to the host, viewers show the last state they received until the connection returns.',
        ],
      },
      {
        title: 'A match does not start or finish',
        text: [
          'A match stays open when a value is missing or tied, or the target has not been reached. It cannot run before the round starts, without court capacity, while an earlier match is open, or with an unknown position. Check the global and the per-round court limit.',
        ],
      },
      {
        title: 'Data seems lost',
        items: [
          'Check that you use the same address, browser and profile as before (for example localhost:8080 and the live version are different), and not a private window.',
          'Open the tournament list: the tournament may be saved there under another name, or another one is active.',
          'Clearing site data deletes the tournament. Restore the latest JSON export with Import.',
          'If the warning "Your changes are not being saved" is shown, export now, free space and reload only afterwards.',
        ],
      },
      {
        title: 'Phones or viewers cannot connect',
        items: [
          'Use the viewer address that the start script prints, not localhost. All devices must be in the same network (Wi-Fi or hotspot), and the firewall must allow the port. Some guest networks isolate devices from each other.',
          'After a network change or reboot the laptop may have a new address: start the script again. With a VPN or several adapters set TOURNY_VIEWER_URL explicitly.',
          'The address has to start with http://, not https://.',
          'On Linux, Docker 28 or newer is needed so that the organiser port is not reachable from the network.',
        ],
      },
      {
        title: 'Viewers do not update',
        items: [
          'The header of the organiser page shows "Live connection active" or "Not live — reconnecting". If it is not live, check that the host still runs and the organiser page is open; it publishes again within seconds.',
          'Reload the viewer page. A viewer that was turned away because the host was full reconnects by itself after a while.',
          'After a restart of the host the viewers show data again as soon as the organiser page has published (within about 5 seconds).',
        ],
      },
      {
        title: 'A QR code does not work',
        items: [
          'A registration code works once and only for 10 minutes while it is shown. Use "New code" if it expired or was used.',
          'A new registration replaces the phone registered before. If a player cannot report, check the Registration page and whether reporting is switched on.',
          'Phones have to reach the viewer address, so the same hints as for viewers apply.',
        ],
      },
    ],
  },
  {
    slug: 'version-history',
    title: 'Version history',
    summary: 'Released versions and the changes included in each release.',
    sections: [
      {
        title: 'v5.3.1',
        subsections: [
          {
            title: 'Bugfixes',
            items: [
              'Unsaved changes are no longer dropped silently: when the settings page (also those of a stored tournament) or the phase editor of the Rounds page has edits, leaving through the navigation, the header, the "Back" button or the browser\'s Back button asks "Discard changes?" with "Discard" and "Keep editing"; closing or reloading the tab shows the browser\'s own warning. "Save" and "Cancel" leave without asking, and nothing is asked right after opening or saving.',
              'Escape now closes the phase editor like "Cancel" (and asks first when there are edits).',
              "Leaving the settings with the browser's Back button now returns the keyboard focus to the control that opened them, like the buttons of the page do.",
              'The documentation of the default points per set now says that badminton uses 15.',
            ],
          },
        ],
      },
      {
        title: 'v5.3.0',
        subsections: [
          {
            title: 'Features',
            items: [
              'The settings are now a page of their own instead of a narrow panel at the side: they open inside the normal layout with the header and the navigation, in wide cards for General, Schedule and reporting, Sport and scoring, Tie-breakers, Teams (only for team tournaments) and Data (export, import and "Delete all", moved here from the bottom of the panel). On wide screens a list of links on the left jumps to a card, on narrow screens and phones the cards sit in one column below it. "Save" and "Cancel" stay in a bar at the bottom of the window while you scroll, and the page has its own "Back" button as well as the one in the header. Saving, the notice about settings that changed in the meantime and the settings of tournaments that are not open work as before.',
              'Because the settings are a page, Escape no longer closes them (it still closes the questions that open on top, such as the one about importing a file); "Cancel", "Back" and the settings button in the header leave the page without saving. Opening the page puts the keyboard focus on its heading, and leaving it returns the focus to the control that opened it.',
            ],
          },
        ],
      },
      {
        title: 'v5.2.0',
        subsections: [
          {
            title: 'Features',
            items: [
              'The phases are now set on the Rounds page instead of the settings: a "Phases" panel at the top lists them, "Edit phases" opens the phase cards (add, remove and move phases, mode, who enters, own match format and tie-breakers) and "Save phases" applies them, "Cancel" discards the edits. Saving works exactly as the settings did before: started phases stay locked, rounds, teams and undo behave the same. The settings page and the settings of a stored tournament no longer show the phases and keep them as they are; only the open tournament has its phases edited, on its Rounds page. Viewers and phones get no edit controls.',
            ],
          },
        ],
      },
      {
        title: 'v5.1.1',
        subsections: [
          {
            title: 'Bugfixes',
            items: [
              'Badminton now starts with the current standard of 15 points per game (still best of three games) instead of 21 when you choose the sport for a new tournament or switch to it; existing tournaments and backups keep the points they stored.',
            ],
          },
        ],
      },
      {
        title: 'v5.1.0',
        subsections: [
          {
            title: 'Features',
            items: [
              'Self sign-up by QR code: with the local network server, the Registration page and the large registration view show one QR code and link for the whole tournament, apart from the one-time codes of single players. Players scan it with their phone, type their name (for fixed teams the team name and optionally the members, one per line) and are added to the table like with "Add players", as checked in; the phone is registered at once, and if players may report results it can do so without a second scan (otherwise it says that reporting is switched off). The same rules as for adding by hand apply: names are trimmed, an empty name or one that is taken (ignoring case) is refused, names may have 80 characters, a team 20 members. The new setting "Self sign-up by QR code" is on by default, also for tournaments and backups of earlier versions. Signing up is only possible before the first round has started, and while a bracket or groups can still take participants; afterwards, or when the setting is off, the phone says so in a friendly message. Each phone can sign up 3 people per tournament; that limit only keeps things fair, because the phone chooses its own identifier. The real limits are those of the host: at most 20 attempts per minute per network address, 120 per minute in total, 10 open sign-ups per network address and tournament (an answered sign-up frees its place; against floods of names from one device; phones that share one address, for example behind a gateway, count together while they wait) and 500 sign-ups kept at a time (answered ones count for 5 more minutes). Everybody in the Wi-Fi who has the link can sign up, so switch the setting off when that is not wanted. Names without visible characters, or that differ only by invisible characters, count as empty or as taken. The form is accessible: the team name field switches off the autofill of the browser, an error is linked to the field, and the focus moves to the confirmation after a successful sign-up.',
              'Confirming sign-ups: the new setting "Confirm sign-ups" (off by default) holds every self sign-up until the organiser decides. The Registration page lists the waiting sign-ups with their name (and members) and the buttons Accept and Decline, headed by a count; the Registration entry of the navigation shows the count too, and screen readers are told when a sign-up arrives. The phone says that it waits for confirmation and keeps asking until the answer comes: the 45 seconds that apply to sign-ups added at once do not count here, the host keeps such a sign-up for an hour (at most 100 wait at the same time, so many waiting sign-ups can occupy these places until you decide or the hour has passed), after that the entry disappears from the list and the phone is told that nobody answered, so the person has to sign up again. A phone that is reloaded while it waits keeps waiting for the same sign-up, and a sign-up you have accepted is not added a second time if it arrives again. How long a sign-up still waits is counted from what the server says, so a wrong clock of your computer does no harm; the phone remembers its waiting sign-up for each tournament. If the phone had given up already when you accept, or the server had answered the sign-up before, the message says so. Accepting adds the person like "Add players" does and registers the phone at once; declining tells the phone in a friendly message. The rules are checked again when you accept (a name taken in the meantime is refused and shown to you), and a sign-up that breaks a rule, such as an empty or taken name, is refused at once without asking you. The waiting list is kept in the browser of the organiser and rebuilt from the host after a reload.',
              'Late registration: the new setting "Allow late sign-up after the start" (off by default) keeps self sign-up open after the first round has started, but only with the confirmation of the organiser, whatever the setting "Confirm sign-ups" says. An accepted person is added exactly like with "Add players" in a running tournament: in a Swiss phase they join from the next round that is created, with no results yet, they are ranked at the end and can get a bye at once when the number of players is odd, and rounds that are already paired keep their pairings ("Recalculate pairings" of a round that has not started includes the person); a bracket or groups that are already running cannot take anybody, so the phone is told that sign-up is closed, and check-in is over after the start. The phone says that the tournament has started and that the organiser has to confirm.',
            ],
          },
          {
            title: 'Bugfixes',
            items: [
              'Participants who are added while a Swiss phase is running (with "Add players", by CSV import or by late self sign-up) are now paired from the next round that is paired: before, they stood in the table but were never given an opponent or a bye, and the round showed an empty place instead.',
            ],
          },
        ],
      },
      {
        title: 'v5.0.0',
        subsections: [
          {
            title: 'Features',
            items: [
              'Player self-reporting: with the local network server, the new Registration page of the organiser lists every player or team with their registration status and shows a one-time QR code and link, valid while it is shown and at most 10 minutes, with which a phone is registered for them; codes can be renewed and registrations revoked, and deleting a participant or all data, or replacing the tournament by another file, revokes the affected phones for good, also when that is undone. The new setting "Players can report results" (off by default) switches registration on. Scanning the code opens a page for the phone (the code is removed from the address bar at once) that registers it, remembers the registration per tournament in that browser, shows who it is registered as, for which tournament and whether it is connected, explains used or expired codes, another open tournament or switched-off self-reporting, and can unregister the phone again; drawing teams also ends the registrations of the people who are replaced. On the same page the player sees the current and next match (opponent, court, start time) and the own past matches, and enters the result according to the scoring rules of the sport (games with points, game winners, a single score or win/draw/loss), always with the own side first and checked like the organiser\'s entry; nothing is sent before a second step to check it. The opponent confirms or corrects it (a correction with the same values as the first report counts as a confirmation), a correction is accepted or rejected, and clear texts say whether the phone waits for the opponent, the result counts, the report was discarded or the match is locked and both should go to the organiser. Without a connection the phone keeps the newest entry of a match and sends it again by itself, and gives it up when the match has changed meanwhile. If the organiser’s computer refuses an entry the server had already taken (invalid entry, self-reporting switched off meanwhile, match locked or with a result, opponent’s report changed), the phone stops sending it, tells the player why and what to do next (go to the organiser, or look at the current state and try again); only the newest few refusals (5 per player, 200 in total) are kept in the private part of the tournament, those of a deleted participant are removed, and they never reach viewers or exported files.',
              'Organiser override for player reports: every match on the rounds page of the organiser shows its report status (reported, corrected, confirmed, conflict, locked) and opens a dialog with the reported values, the history of who did what and when, and buttons to lock or unlock the match and to discard a report. A result typed in by the organiser always counts, also after a confirmation. A conflict (a rejected correction, or an agreed result that could not be stored) is final: it can be neither unlocked nor discarded, the organiser has to check it and enter the result, and removing that result again brings the conflict back. These actions end the undo history, so that undoing an earlier change cannot bring back a lifted lock or a discarded report. The settings also offer an optional "Report time limit (minutes)" next to the switch for player reports.',
              'Notifications for player reports: a bell in the header of the organiser opens an inbox with the open conflicts, which stay until the result is entered, and the latest confirmations, accepted corrections and overdue reports, each with a jump to the match. New ones also appear as popups (conflicts stay open until closed or handled), a reload does not announce old ones again, and on the tournament computer system notifications can be switched on for the time the window is in the background, shown once even with several tabs. The page on the phone shows a banner when the opponent reported or corrected a result or the player should go to the organiser, counts it in the tab title and vibrates where the browser allows it; phones get no system notifications, so the page has to stay open.',
              'Time limit for player reports: with a "Report time limit (minutes)", a report or correction that the other side has not answered in time is listed once in the notifications of the organiser as overdue, and the phone of that side shows a reminder. The time counts from when the entry arrived, also after a reload; with several tabs one of them checks, and what could be undone stays undoable.',
              'Messages to players: the organiser sends a short plain-text message (up to 280 characters, with templates) to a registered phone, from the table of participants, the Registration page or a match, there to both sides. The phone shows it as a dialog, announces it, counts it in the tab title, vibrates where the browser allows it and confirms it with "Read"; while the player is typing, only a notice appears. The organiser sees whether it was read, delivered or the phone is not connected; an offline phone gets it when it reconnects. Messages never reach viewers or exported files, and undoing neither removes nor sends them again.',
              'Large registration view for a projector or tablet: "Present QR codes" on the Registration page, and on the Rounds page while self-reporting is switched on, opens a full screen view over the current page that shows the name and one large QR code of the chosen participant, never more than one code. It confirms a successful scan, jumps to the next participant without a phone on request or, if switched on, by itself, and cancels a code as soon as it is no longer shown.',
              'Round time limit: the new optional setting "Round time limit (minutes)" shows a countdown (mm:ss) for the current round, counted from the start of the round, in large type in the presenter and compact in the rounds page of the organiser; when the time is up it shows "Time is up" with the overtime in a steady colour without flashing. Viewers compute the same countdown from the start time with their own clock, the organiser can add 5 minutes per press, and screen readers only get a polite announcement at 5 minutes left, 1 minute left and when the time is up.',
              'Printable pairing lists and score sheets: the new Print menu in the actions of a round (organiser only) opens a print view of that round without the app layout, on a light background, and starts the print dialog: the pairing list shows time, court, match label or group, both sides and the format in large type, and the score sheets show one sheet per match with court, time, round, group or bracket label, the format (games to win and points per game in the terms of the sport), empty boxes per game for both sides, a winner field and signature lines for both sides and the umpire, two sheets per A4 page with cut lines, and no sheet for matches that already have a result. The print view also works on screen with a Print button and a switch between both views.',
              'Check-in before the start: the new tournament setting "Check-in before the start" (off by default) shows a check-in toggle per participant on the table page, a counter ("3 of 8 checked in") and buttons to check in everyone or reset, while the tournament has not started. Starting the first round or bracket asks whether to withdraw everyone who is not checked in; the scheduled automatic start withdraws them without asking, unless fewer than two participants would stay (then nobody is withdrawn, and the manual start offers starting with everyone). Brackets are rebuilt and walkovers awarded like for any withdrawal, and the withdrawals and the start can be undone together.',
              'Rating and seeding by rating: every participant can have an optional rating (Elo, DWZ, LK or any number), entered in the table edit mode or imported from a rating, Elo, DWZ, LK or Wertung column of a CSV file. The new "Seed by rating" button sorts the seeding by rating (unrated participants keep their order at the end), respects the seeding lock and can be undone; the new setting "Rating direction" says whether higher (default) or lower ratings, as for the German LK, are strong. The table shows a Rating column as soon as someone has a rating (also in the CSV export), and the new Rating tie-breaker ranks equal match points by rating, unrated last.',
              'Swiss phases can plan their number of rounds: the phase settings suggest ceil(log2 N) rounds with a "Use suggestion" button, and with a planned number the phase is complete after its last round (no further "Create round" button, the next phase can start), the rounds, presenter and viewer show "Round x of y", and the number can be raised later but not set below the existing rounds; phases without a planned number stay open-ended as before.',
              'Side balance for Swiss phases: the new phase setting "Balance sides (e.g. white/black)" (off by default) assigns side A or B per pair after the pairing without changing who plays whom, also in accelerated and Danish phases and in round 1 (alternating by seed): whoever had fewer A matches so far gets A, nobody gets the same side three times in a row if avoidable, otherwise the side alternates from the last round and the participant listed first by the pairing (normally the better ranked) gets A; byes and forfeits (walkovers) do not count. The match history of a participant shows the side and the difference A minus B per round. The optional Dutch/FIDE pairing by score groups is not part of it.',
              'New tie-breakers for the configurable ranking: head-to-head (a mini-table of the matches among exactly the tied participants, evaluated as a whole group so three-way ties stay consistent), game difference, point difference, number of wins and Sonneborn-Berger (match points of defeated opponents plus half of drawn opponents; a bye adds 0).',
              'Tie-breaker names follow the sport: the settings of the tournament and of each phase now say set, goal, map, frame or leg difference (and sets, goals, maps, frames or legs won and lost) according to the chosen sport, also before saving and for tournaments that are not open.',
              'Walkover ("w.o.") results: the new flag button of an open match awards the match to one side, which counts as a win with the minimum winning score of the sport (all games needed to win, for example 21:0 per game; 3:0 goals in football; only a win for sports without scores) and is marked "w.o." in the rounds, the history, the bracket and the presenter; the undo button next to it takes it back. When a participant withdraws, their open matches, also in later rounds and in bracket matches once both sides are known, are awarded to the opponents automatically (switchable in the settings) and taken back when the withdrawal is undone; the winner advances in brackets. Matches of drawn team lineups and matches where both sides withdrew stay open, and an automatic walkover that you take back is not awarded again. In Swiss phases only started rounds are awarded, so planned rounds can still be paired again; in a running tournament, open matches of participants who withdrew earlier are awarded with the next change.',
              'CSV import and export: the dialog for adding participants reads names from a CSV file or pasted CSV text (columns name and, for fixed teams, members separated by "|"; delimiter semicolon, comma or tab, optional header row in English or German, quoted cells, UTF-16, UTF-8 or Windows-1252) with a preview of the number of entries and warnings for skipped lines, duplicate names and ignored columns (club is not stored; a rating column is imported as the rating) before anything is added, and it respects the lock of running brackets and groups. The table and rounds pages have an Export CSV button that downloads the ranking as shown (with the tie-breaker columns) or all matches (round, phase, group, bracket, match, court, both sides, points of every game, result, walkover and its winner, and byes; the table export is the participant table without separate group tables) as a semicolon-separated UTF-8 file with a byte order mark that Excel opens correctly (scores and results are numbers in their own columns, decimals use a comma in German), with cells that start with =, +, - or @ neutralised against formula injection.',
              'The settings of every tournament in the tournament list can now be opened and saved with the new settings button of its row, without making it the open tournament: the sport and phase locks follow that tournament, importing and deleting everything are only offered for the open tournament, and a tab that has the tournament open picks up the saved settings.',
              'Undo for destructive actions: deleting a participant or round, withdrawing, shuffling or reordering participants, recalculating pairings, drawing teams, deleting all data, replacing the tournament by an import and saving settings that regenerate rounds show a message with an Undo button for 10 seconds (it stays while hovered or focused), and the last 20 such changes of the open tournament can be undone with the new Undo button in the header or Ctrl+Z (not while typing in a field) as long as nothing else changed since: any other edit, such as a score or a rename, or a change from another tab ends the history so that no later edit is lost; the history is kept in memory only and also ends when another tournament is opened or the page is reloaded, and viewers cannot undo.',
            ],
          },
          {
            title: 'Bugfixes',
            items: [
              'The tournament list updates at once after renaming or deleting a tournament that is not open: it kept showing the old name or the deleted tournament until the page was reloaded.',
              'Display addresses without a page, such as ?readonly=1&focus=1&rotate=1 on the root address, keep their parameters when they are redirected to the table: before, the large view and the automatic rotation were not switched on, and reloading a read-only tab opened the tournament for editing. The same applies to the addresses of pages that are not available (settings, tournament list, registration and sharing in a read-only tab or for viewers).',
              'Creating a tournament, opening another one and deleting the open one show their confirmation message in the tournament list; it was never shown.',
              'The page for sharing the tournament with the address and the QR code for viewers can be opened again: it was only reachable by typing its address and is now in the navigation of the organiser on the local network host. A read-only tab no longer opens it.',
              'In the header of the organiser on the local network host, narrow screens no longer push buttons out of the window or hide the logo under the search button: below 520 px the buttons move closer together and the documentation moves into the menu, the tournament name is shortened to the room that is left, and below 380 px only the logo (still the link to the table) is shown.',
              'In the light theme, muted texts (navigation, help and hint texts, dates, table headers, the version in the footer) and the button to delete all data have enough contrast.',
              'Confirming an input method (e.g. Japanese) with Enter no longer triggers search, renaming, rating changes or adding participants.',
              'Importing a file in the settings no longer replaces the current tournament without asking: a dialog offers importing it as a new tournament (the default), replacing the current one or cancelling, and the table and rounds pages now show a notice with a link to the settings while round 1 is still waiting to start automatically at the scheduled time.',
              'In dark mode, native browser controls and scrollbars (check boxes, drop-down lists, file buttons and input fields) are dark too, the player comparison no longer shows white table cells, and the print view stays light, so its headings are readable.',
              'The settings dialogs of a round and a match show the "fixed number of games" check box with its full label and no horizontal scrollbar.',
              'In dark mode, hovered icon buttons, the search controls, help, warning and error texts in dialogs, forms and lists (including the "Conflict" button of a match with player reports) are readable, and in the light theme so are the "Reported" and "Corrected" buttons.',
              'In dark mode, the secondary buttons (such as "Cancel"), the walkover, print and game winner options and the page footer use the colours of the theme and no longer look light and disabled.',
              'Jumping to a search result highlights it with a pulse again, and the icon of the active view rotation spins again.',
              'Group tables stay inside their card: they no longer overlap or stick out, and their captions have some space to the edge.',
              'Dialogs no longer show a scrollbar although their content fits, and the explanation in the match settings and the team member editor keep their distance from the edges.',
              'The file button for the CSV import looks like the other buttons of the app.',
              'No scrollbar is shown when the page content fits the window.',
              'Opening a file such as the web app manifest directly in a browser tab no longer replaces the offline start page of the installed app: only HTML pages of the app are stored as the offline shell.',
              'A Swiss pairing in a late round of a large field no longer risks freezing the app when no rematch-free pairing exists: the search is now limited and falls back to the pairing with the fewest rematches.',
              'Deleting a round and changing the sport or scoring rules are now also refused by the app itself, not only hidden in the interface: a round with entered scores (sets, points or an outcome) and the rounds of a bracket or groups can no longer be deleted, and the sport and scoring rules are locked with an explanation once rounds exist that cannot be rebuilt or deleted, and changing them while a generated bracket or groups have no results rebuilds them with the formats of the new sport.',
              'Unsaved edits in the settings are no longer discarded when the stored settings change in the meantime (for example in another tab, after an import or when the scheduled start passes): your changes are kept, untouched fields take the new values and a notice explains that your changes are applied when you save.',
              'Damaged or hand-edited tournament files are now checked when importing or loading: unknown round titles, absurd numbers (for example thousands of courts), duplicate participant or phase IDs and malformed standings, places or bracket links are rejected or corrected instead of freezing the app, and an unexpected error on a page shows a recovery screen with JSON export, the tournament list and reload instead of a blank page. Importing a valid file in the tournament list that cannot be stored now says so (full browser storage) instead of reporting a broken file, and exported files of every phase type are covered by import round-trip tests.',
              'Failed saving (for example a full browser storage, or storage that is blocked or unavailable) is no longer silent: a persistent warning explains that changes are not saved, offers exporting the tournament and links to the tournament list to delete old tournaments, asks for confirmation before you open or create another tournament and lose unsaved changes, and disappears after the next successful save.',
              'Changing the seeding or adding, deleting or withdrawing participants after the bracket or groups were generated now rebuilds them while no result exists; once a result exists (or the first round started), the seeding and adding participants are locked with an explanation instead of silently having no effect.',
              'Entering scores stays responsive in large tournaments: results are saved and published after a short typing pause (and immediately when leaving the page), and the ranking is no longer recalculated for every round on each keystroke.',
              'A score typed just before reloading or closing the page is no longer lost.',
              'Only the computer running the local network host can control the tournament; other devices on the network can no longer pretend to be the organiser.',
              'The local network host no longer stops when it receives a malformed request.',
              'The local network host limits live connections, drops stalled viewers and sends security headers.',
              'Swiss pairings count results against participants who withdrew later, matching the table.',
              'Participants who are already part of a round can no longer be deleted (which silently changed the results and ranking of their opponents); withdrawing remains possible.',
              'The timings of the read-only display match the documentation: the rounds page scrolls to the running match after 10 seconds without interaction (it did after 5 seconds), and in full screen the mouse pointer hides after 5 seconds (it did after 3 seconds).',
              'With a knock-out, double knock-out, placement or groups phase the table page now also lists the participants with all their controls (seeding order, rename, delete, withdraw, team members) below the phase standings, so participants can be managed before and after the bracket exists.',
              'In the phase settings, the check boxes for an own format of the final, the semifinals, the quarterfinals or the last rounds of a bracket can be seen and ticked again (they were squeezed to zero width), and "Play a grand final reset" shows its check box next to its label with the explanation below.',
              'The table tab of a later phase that has not started yet only says so, instead of an empty participant table with "0 registered".',
              'Renaming a participant to an empty name in the table edit mode keeps the old name instead of leaving a row without a name, and spaces around a new name are removed.',
              'Sorting the table by position works in both directions, and the position column is announced as sorted ascending in the official order (it said descending before).',
              'Before the first round starts, the column headers of the table are plain text: the table is the seeding list then, and the headers no longer look sortable or are announced as sorted.',
              'With "Draw teams once" the table, the add dialog and the members button treat the entries as people until the teams are drawn ("All players", "Add player"), and as teams after the draw; members in imported CSV text are ignored before the draw, and the import preview says why.',
              'The ranking table, the group tables and the player comparison show decimal numbers in the notation of the language, for example the table points of a draw as "0,5" and half points as "10,5" in German instead of with a decimal point, and a difference that rounds to zero as "0" instead of "-0".',
              'The names in the placements of a bracket and in the group tables are shown as normal text instead of in the small grey style of the column headings.',
              'On narrow screens the bye of a round moves below the round title, and a long name no longer makes the page wider than the screen.',
              'The withdraw button of every table row names the participant for screen readers (for example "Withdraw participant: Anna"), like the delete button.',
              'Buttons with a visible text no longer read their name twice to screen readers (for example "Done Done") while their tooltip shows on hover or keyboard focus.',
              'The question before the start names a single participant who is not checked in in correct German ("1 Person ist nicht eingecheckt").',
              'The seeding order can be changed with the keyboard and on touch devices, and the delete icon in the table has sufficient contrast.',
              'With two placement phases, the seeding and round format fields in the settings belong to their own phase: their ids were the same in both phases, so labels and screen readers pointed to the fields of the first one.',
              'In a placement bracket, sides that wait for an earlier match read "Winner of M3" or "Loser of M3" as documented, without the places of that match ("Winner of M3 · 1–4").',
              'Screen readers name the round lists of a double elimination bracket with their bracket ("Winners bracket Round 1", "Losers bracket Final") instead of the same "Round 1" twice.',
              'Two unnamed phases of the same mode are told apart by their number ("Swiss system (Phase 2)") in the phase tabs, the "Start next phase" button, the results export and the print view.',
              'Rounds of a placement bracket are titled "Placement round 1" instead of repeating "Round 1 – Round 1".',
              'Screen readers name a round without a title "Round 1" instead of "Round 1 –".',
              'The goal fields of a football match are named "Goals: Anna" for screen readers instead of "Goals 1: Anna".',
              'With a single phase the table page no longer refers to phase tabs that do not exist (an invalid reference for screen readers).',
              'Calculating the pairings of a new round reports "Pairings of round 1 calculated" next to its undo button instead of "recalculated".',
              'Closing the settings (also those of a tournament that is not open) with Escape or a button returns the keyboard focus to the control that opened them instead of dropping it to the page.',
              'Printing any page no longer shows the header, navigation, footer and skip link of the app, and the printed documentation no longer has the page list beside the text; before, only the table and rounds pages left them out.',
              'An unknown address of the app shows the table instead of an empty page.',
              'A long tournament name no longer makes the header of the organiser on the local network host wider than a phone screen: the name is cut off with an ellipsis.',
              'The file names of exports write umlauts out ("Frühjahrs-Cup" becomes fruehjahrs-cup.json) instead of dropping them (fr-hjahrs-cup.json).',
              'The German button to delete all data reads "Alles löschen" like its question, instead of "Lösche alles".',
            ],
          },
        ],
      },
      {
        title: 'v4.0.0',
        subsections: [
          {
            title: 'Features',
            items: [
              'Configure several tournament phases with participant transitions.',
              'Add the single elimination (knock-out) mode with byes, an optional match for third place, a format per round and placements.',
              'Add the double elimination mode: losers drop into a losers bracket, everybody is out after two losses, and an optional grand final reset is played only when needed.',
              'Add the group phase (round robin) with several groups, one or two meetings, a table per group and the best N of every group advancing to the next phase.',
              'Add the placement bracket mode: every match narrows the final place (1–8 / 9–16, then 1–4, 5–8 …) until every participant has an exact place, with byes for odd groups.',
              'Choose a Swiss variant per phase: accelerated (Baker) or Danish pairing.',
              'Form teams of several players: enter the members of fixed teams, draw teams once, or draw new partners every round (Swiss phases, ranked per person).',
              'Choose a sport (volleyball, badminton, football, eSports, snooker, darts) that sets the scoring rules and terminology (sets, goals, maps, frames, legs).',
              'Allow draws: football scores, a fixed number of games per match, and win/draw points in the table (with draws and table points columns).',
              'Record matches without sets as win, draw or loss.',
              'Manage several independent tournaments in one browser: create, switch, rename, export, import and delete them from a new tournament list.',
              "Configure the tie-breakers of the ranking per tournament and per phase, and add Buchholz, Median Buchholz and opponents' performance.",
              'Set the match format per round and per match.',
              'Presenter view: show the current round first (finished rounds below) and return to it on every view switch.',
              'Store tournaments in a versioned format (v2) with automatic migration of existing data.',
              'Link the footer version to the version history documentation.',
            ],
          },
          {
            title: 'Bugfixes',
            items: [
              'Live viewers on the local network receive tournament updates again when the app is installed or cached (the service worker no longer intercepts the live API).',
              'Presenter view: show individual game scores as large as the names, let player names use the free table width and fix light table headers in dark mode.',
              'Hide table and round action controls from print views.',
              'Count only the games up to and including the deciding game in the table and player history when the games to win of a round are lowered after results were entered.',
              'Danish Swiss phases no longer offer "Recalculate bye": the Danish bye is fixed by its rule, and the bye reroll of accelerated phases now ranks like the pairing.',
            ],
          },
        ],
      },
      {
        title: 'v3.0.0',
        subsections: [
          {
            title: 'Features',
            items: [
              'Improve round score progression and bye handling.',
              'Add print mode.',
              'Add the player comparison overlay.',
              'Keep documentation headings visible while scrolling.',
              'Show the release version in the footer.',
              'Reduce Redux-driven rendering and enable the React Compiler.',
              'Move tournament state to Redux.',
              'Split styling into CSS modules and remove Tailwind.',
            ],
          },
          {
            title: 'Bugfixes',
            items: [
              'Scale focus-mode set scores to the available container width and set count.',
              'Fix round-one pairing and lower-bracket pairing issues.',
              'Fix bye selection and rerolling after a bye swap.',
              'Count byes as best-possible wins.',
              'Fix player positions appearing before a match finishes.',
              'Stabilize the round layout.',
              'Refine drag-and-drop accessibility.',
              'Skip non-droppable controls during keyboard drag-and-drop.',
              'Keep layout links out of the tab order during keyboard drag-and-drop.',
              'Restore top-menu focus behavior.',
              'Improve dark-mode dialog contrast.',
              'Make byes clickable in the player overlay.',
              'Fix focus-mode idle scrolling.',
              'Make tournament menus sticky.',
              'Update container names and local start/build scripts.',
            ],
          },
        ],
      },
      {
        title: 'v2.1.2',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Fix time handling between rounds.'],
          },
        ],
      },
      {
        title: 'v2.1.1',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Improve start-time handling and round-related UX.'],
          },
        ],
      },
      {
        title: 'v2.1.0',
        subsections: [
          {
            title: 'Features',
            items: ['Enhance tournament views and round management.'],
          },
        ],
      },
      {
        title: 'v2.0.4',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Update dependency automation and formatting configuration.'],
          },
        ],
      },
      {
        title: 'v2.0.3',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Increase the maximum winning-games setting to 99.'],
          },
        ],
      },
      {
        title: 'v2.0.2',
        subsections: [
          {
            title: 'Features',
            items: ['Improve match scoring, read-only links, service-worker caching, and layouts.'],
          },
        ],
      },
      {
        title: 'v2.0.1',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Improve interactive control semantics.'],
          },
        ],
      },
      {
        title: 'v2.0.0',
        subsections: [
          {
            title: 'Features',
            items: [
              'Add the responsive interface, accessibility improvements, sharing, bilingual documentation, search, and storage architecture updates.',
            ],
          },
        ],
      },
      {
        title: 'v1.2.2',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Improve rerolling existing match scores.'],
          },
        ],
      },
      {
        title: 'v1.2.1',
        subsections: [
          {
            title: 'Features',
            items: ['Enable matches across active rounds.'],
          },
        ],
      },
      {
        title: 'v1.2.0',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Fix 404 handling, bye logic, and release workflow warnings.'],
          },
        ],
      },
      {
        title: 'v1.1.1',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Maintenance release.'],
          },
        ],
      },
      {
        title: 'v1.1.0',
        subsections: [
          {
            title: 'Features',
            items: ['Add PWA installation and offline support.'],
          },
        ],
      },
      {
        title: 'v1.0.2',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Fix the build configuration.'],
          },
        ],
      },
      {
        title: 'v1.0.1',
        subsections: [
          {
            title: 'Bugfixes',
            items: ['Maintenance release.'],
          },
        ],
      },
      {
        title: 'v1.0.0',
        subsections: [
          {
            title: 'Features',
            items: ['Initial release.'],
          },
        ],
      },
    ],
  },
]

const de: DocPage[] = [
  {
    slug: 'getting-started',
    title: 'Erste Schritte',
    summary:
      'Turnier einrichten, Teilnehmende hinzufügen, Runden erstellen und Ergebnisse erfassen.',
    sections: [
      {
        title: 'Turnier konfigurieren',
        text: [
          'Öffne über das Zahnrad die Turniereinstellungen und lege Name, Teilnehmendentyp, Spielfelder, Gewinnsätze und Standardpunkte pro Satz fest. Änderungen werden erst mit „Speichern“ angewendet; „Abbrechen“ verwirft den Entwurf.',
        ],
        links: [{ label: 'Einstellungen öffnen', to: '/settings' }],
      },
      {
        title: 'Teilnehmende hinzufügen',
        items: [
          'Öffne die Tabelle und wähle Bearbeiten.',
          'Wähle Hinzufügen, trage pro Zeile einen Namen ein und bestätige.',
          'Mindestens zwei aktive Teilnehmende sind nötig. Doppelte Namen erzeugen eine Warnung.',
          'Ist in den Einstellungen „Check-in vor dem Start“ eingeschaltet, zeigt die Tabelle bis zum Start pro Teilnehmenden einen Schalter, einen Zähler sowie „Alle einchecken“ und „Check-in zurücksetzen“. Beim Start der ersten Runde oder des Turnierbaums wird gefragt, ob alle, die nicht eingecheckt sind, zurückgezogen werden sollen; der geplante automatische Start zieht sie ohne Rückfrage zurück, solange mindestens zwei Teilnehmende bleiben.',
          'Ratings: Im Bearbeitungsmodus hat die Tabelle eine Spalte Rating mit einem Zahlenfeld pro Teilnehmendem (Elo, DWZ, LK oder eine andere Zahl; leer bedeutet ohne Rating). Die Spalte erscheint auch, sobald jemand ein Rating hat, und gehört zum CSV-Export. „Nach Rating setzen“ sortiert die Setzliste nach Rating, die Stärksten zuerst; Teilnehmende ohne Rating bleiben in ihrer Reihenfolge am Ende. Die Sperre der Setzliste wird beachtet und die Aktion lässt sich rückgängig machen. Ob hohe oder niedrige Ratings stark sind, stellst du in den allgemeinen Einstellungen unter „Rating-Richtung“ ein (Standard: höher ist besser; bei einer deutschen LK „niedriger ist besser“). Der Tie-Breaker Rating lässt sich in den Tie-Breaker-Einstellungen hinzufügen.',
        ],
        links: [{ label: 'Tabelle öffnen', to: '/table' }],
      },
      {
        title: 'Runde erstellen und starten',
        text: [
          'Unter Runden legst du zunächst eine leere Runde an. Die Paarungen werden erst mit „Paarungen berechnen“ erzeugt; bei ungerader Anzahl erhält eine Person ein Freilos.',
          'Vor Ergebnissen kannst du neu auslosen, Namen oder Freilos ziehen und Rundeneinstellungen ändern. Starte danach über das Play-Symbol.',
        ],
        links: [{ label: 'Runden öffnen', to: '/rounds' }],
      },
      {
        title: 'Ergebnisse und Folgerunden',
        text: [
          'Trage nichtnegative, unterschiedliche Werte ein. Die Begegnung endet mit der Zielzahl an Siegen.',
          'Weitere befüllen löst <noch nicht bekannt> auf, sobald frühere Ergebnisse feststehen. Exportiere regelmäßig JSON.',
        ],
      },
    ],
  },
  {
    slug: 'system-overview',
    title: 'So funktioniert das System',
    summary: 'Der vollständige Ablauf von Paarung und Feldvergabe bis zur Ranglistenposition.',
    sections: [
      {
        title: 'Turnierdaten und aktive Teilnehmende',
        items: [
          'Zurückgezogene Teilnehmende werden bei neuen Paarungen ausgeschlossen, bleiben aber in der Tabelle sichtbar. Ihre offenen Begegnungen (auch in späteren Runden, sobald beide Seiten feststehen) werden für die Gegner kampflos gewertet (Sieg mit dem Mindest-Siegergebnis, als „kampflos“ gekennzeichnet); die Einstellungen können das abschalten. Begegnungen mit ausgelosten Team-Aufstellungen und Begegnungen, in denen beide Seiten zurückgezogen sind, bleiben offen.',
          'Eine fertige Begegnung erzeugt einen Sieg und eine Niederlage sowie gewonnene/verlorene Sätze und die Punkte aus vollständigen Sätzen.',
          'Offene Begegnungen, unbekannte Plätze und Begegnungen mit gelöschten oder unbekannten Personen zählen nicht für die Rangliste.',
        ],
      },
      {
        title: 'So entsteht die erste Runde',
        text: [
          'Das Anlegen der ersten Runde berechnet noch keine Paarungen. Erst mit „Paarungen berechnen“ werden die aktiven Teilnehmenden in zwei Hälften geteilt und jeweils die Positionen beider Hälften gegeneinander gepaart. Da es die erste Runde ist, gibt es keine früheren Gegner, die berücksichtigt werden müssen.',
          'Bei einer ungeraden Anzahl aktiver Teilnehmender erhält eine Person ein Freilos. Bevorzugt werden Personen mit wenigen bereits gewerteten Freilosen; bei Gleichstand entscheidet der Zufall.',
          'Die Rundenansicht nutzt die Rangliste, die aus den Ergebnissen vor dieser Runde berechnet wurde. In der ersten Runde gibt es noch keine Ergebnisse, daher gilt die Anfangsrangliste. Spielfeldzuweisungen und Paarungen folgen dieser Reihenfolge.',
        ],
      },
      {
        title: 'So werden Folgerunden gepaart',
        items: [
          'Das Anlegen einer Folgerunde erzeugt zunächst nur eine leere Runde. Paarungen und unbekannte Plätze werden erst mit „Paarungen berechnen“ erzeugt.',
          'Die offizielle Rangliste wird aus allen bisher fertigen Ergebnissen berechnet.',
          'Teilnehmende mit abgeschlossener vorheriger Runde werden in die neue Runde übernommen. Noch nicht entschiedene Plätze werden als noch nicht bekannt dargestellt.',
          'Beginnend mit der ersten Person der Rangliste nimmt das System die erste noch verfügbare Person, gegen die sie noch nicht gespielt hat. Das wiederholt sich, bis keine Paarung mehr möglich ist.',
          'Hat eine Person bereits gegen alle übrigen verfügbaren Personen gespielt, wird die erste verfügbare Person als Fallback genommen. Ein Rematch ist dann unvermeidbar.',
          'Sobald unbekannte Plätze aufgelöst werden können, werden zunächst Personen mit gleichem Ergebnisstand und danach die nächste niedrigere Sieggruppe berücksichtigt. Kandidaten werden in offizieller Rangfolge gewählt und Rematches möglichst vermieden.',
        ],
      },
      {
        title: 'So entsteht eine Ranglistenposition',
        items: [
          'Ein Satz zählt nur, wenn beide Werte numerisch, nichtnegativ und unterschiedlich sind.',
          'Eine Begegnung ist fertig, sobald eine Seite die konfigurierte Zahl an Satzsiegen erreicht. Spätere Satzzeilen werden nicht gewertet.',
          'Ein Freilos zählt als bestmöglicher Sieg, sobald die folgende Runde startet: Alle Gewinnsätze der Runde gelten als gewonnen, mit der Standardpunktzahl pro Satz und null gegnerischen Punkten.',
          'Die offizielle Position wird sortiert nach: mehr Siege, spätere Runde des letzten Verlusts, mehr gewonnene Sätze, weniger verlorene Sätze, mehr eigene Punkte, weniger gegnerische Punkte und anschließend alphabetisch nach Name.',
          'Bei gleicher Siegzahl steht eine Person ohne Niederlage vor allen Personen mit Niederlage. Ein späterer letzter Verlust ist besser als ein früherer.',
        ],
        links: [{ label: 'Tabelle öffnen', to: '/table' }],
      },
      {
        title: 'Offizielle Position und Tabellensortierung',
        text: [
          'Die Positionsnummer verwendet immer die offiziellen Kriterien. Die Tabellenspalten können für eine andere Ansicht sortiert werden; eine Änderung der Spaltensortierung verändert weder die offizielle Position noch die Paarungslogik.',
          'Jede Runde hat eine eigene Rangliste, die nur aus den Ergebnissen der vorherigen Runden berechnet wird. Die Tabelle zeigt ausschließlich die aktuellste Gesamtrangliste; eine Spaltensortierung verändert weder die Reihenfolge innerhalb einer Runde noch die Paarungslogik.',
        ],
      },
      {
        title: 'So werden Spielfelder und Starts vergeben',
        items: [
          'Das globale Spielfeldlimit und das Limit der jeweiligen Runde gelten gemeinsam.',
          'Eine Begegnung mit teilweise eingetragenem Ergebnis hat Vorrang vor einer Begegnung ohne Ergebnis. Unbekannte Plätze können nicht starten, und eine Person kann nicht gleichzeitig zweimal spielen.',
          'Eine frühere offene Runde blockiert spätere Runden für die betroffenen Personen. Folgerunden starten automatisch, sobald ihre Plätze bekannt und Felder frei sind.',
          'Jede Begegnung speichert ihre Feldnummer. Gültige bestehende Zuweisungen bleiben erhalten; nach dem Abschluss wird das Feld für die nächste bereite Begegnung frei.',
          'Die erste Runde startet automatisch, sobald das erste Ergebnis eingetragen wird. Auch ein manueller Start vergibt die niedrigsten freien Felder in der deterministischen Reihenfolge.',
        ],
        links: [{ label: 'Runden öffnen', to: '/rounds' }],
      },
      {
        title: 'Rundenablauf im Überblick',
        items: [
          'Leere Runde erstellen.',
          'Mit „Paarungen berechnen“ Paarungen oder unbekannte Plätze erzeugen.',
          'Unbekannte Plätze auflösen, sobald frühere Ergebnisse feststehen.',
          'Bereite Begegnungen innerhalb der verfügbaren Feldkapazität starten.',
          'Ergebnisse eintragen; fertige Begegnungen aktualisieren die Rangliste und geben ihre Felder frei.',
          'Die aktualisierte offizielle Rangliste für die nächste Runde verwenden.',
        ],
      },
    ],
  },
  {
    slug: 'settings',
    title: 'Alle Einstellungen',
    summary: 'Wertebereiche, Vererbung und Auswirkungen aller Einstellungen.',
    sections: [
      {
        title: 'Turniername',
        text: [
          'Standard ist Tourny, maximal 80 Zeichen. Der Name erscheint in Kopfbereich, Browsertitel und Export. Leer wird zu Tourny.',
        ],
        links: [{ label: 'Einstellungen öffnen', to: '/settings' }],
      },
      {
        title: 'Teilnehmendentyp',
        text: [
          'Spieler oder Teams ändert nur Beschriftungen. Daten und Logik bleiben gleich; Teammitglieder lassen sich eintragen oder auslosen (siehe Teams).',
        ],
      },
      {
        title: 'Spielfelder',
        text: [
          'Standard und Minimum sind 1, das Maximum ist 64. Der Wert begrenzt alle parallelen Begegnungen. Dezimalwerte werden abgerundet, ungültige werden 1.',
          'Zusätzlich gilt das Limit jeder Runde. Eine globale Änderung kann vorbereitete Runden starten.',
        ],
      },
      {
        title: 'Standard-Gewinnsätze',
        text: [
          'Erlaubt sind 1 bis 99: 1 ist ein Satz, 2 Best-of-3, 3 Best-of-5.',
          'Die erste Runde nutzt den Standard, spätere erben die vorherige Runde. Bestehende Runden ändern sich nicht.',
        ],
      },
      {
        title: 'Standardpunkte pro Satz',
        text: [
          'Standard sind 21 Punkte (Badminton: 15), das Minimum ist 1. Die Einstellung wird für die synthetische Wertung gewerteter Freilose verwendet. Eine Änderung aktualisiert bestehende Freilose nach dem Speichern.',
        ],
      },
      {
        title: 'Rundeneinstellungen',
        text: [
          'Das Zahnrad überschreibt Gewinnsätze und Spielfelder dieser Runde und beeinflusst Eingabe, Abschluss, Tabelle und Feldbelegung sofort.',
        ],
        note: 'Nachträgliche Änderungen können Begegnungen wieder öffnen oder spätere Sätze ignorieren.',
      },
      {
        title: 'Zeitlimit pro Runde',
        text: [
          'Die optionale Einstellung „Zeitlimit pro Runde (Minuten)“ ist standardmäßig aus (0). Mit Limit zeigt die aktuelle Runde einen Countdown, der beim Rundenstart beginnt und mm:ss herunterzählt. Nach Ablauf erscheint „Zeit abgelaufen“ mit der Überziehung, in einer ruhigen Farbe ohne Blinken.',
          'Die Organisation kann mit dem Button neben dem Countdown jeweils 5 Minuten hinzufügen; die Zusatzminuten werden je Runde gespeichert. Bei überlappenden Runden erscheint der Countdown an der aktuellen (der frühesten laufenden) Runde. Zuschauende berechnen denselben Countdown aus der Startzeit der Runde mit der Uhr ihres Geräts, die Uhren sollten also richtig gehen; eine nachgehende Zuschauer-Uhr zeigt nie mehr als das Limit.',
        ],
      },
      {
        title: 'Sprache, Design und Daten',
        text: [
          'Browsersprache de wählt Deutsch, sonst Englisch. Das Design folgt dem System. Export sichert, Import legt eine Datei als neues Turnier an oder ersetzt das geöffnete, Alles löschen entfernt Turnierdaten, behält aber Einstellungen.',
        ],
      },
    ],
  },
  {
    slug: 'rounds-and-pairings',
    title: 'Runden und Paarungen',
    summary: 'Schweizer System, Freilose, unbekannte Plätze und parallele Spielfelder.',
    sections: [
      {
        title: 'Schweizer Paarung',
        text: [
          'Lege zuerst eine Runde an und wähle dann „Paarungen berechnen“. In der ersten Runde werden die aktiven Teilnehmenden in zwei Hälften geteilt und jeweils die Positionen beider Hälften gegeneinander gepaart. Ab Runde zwei folgt die Auslosung der offiziellen Rangliste: Jede verbleibende Person spielt gegen die erste Person in der Reihenfolge, gegen die sie noch nicht gespielt hat.',
          'Wenn kein ungespielter Gegner übrig bleibt, wird notwendigerweise die erste verfügbare Person genommen; dann kann ein Rematch entstehen.',
        ],
        links: [{ label: 'Runden öffnen', to: '/rounds' }],
      },
      {
        title: 'Freilose',
        text: [
          'Bevorzugt werden Personen mit wenigen bereits gewerteten Freilosen, Gleichstände entscheidet der Zufall. Ein Freilos zählt als bestmöglicher Sieg, sobald die folgende Runde startet: Alle Gewinnsätze gelten mit der Standardpunktzahl als gewonnen, gegnerische Punkte sind null.',
        ],
      },
      {
        title: 'Unbekannte Plätze',
        text: [
          'Weitere befüllen löst bestimmbare Plätze auf, bevorzugt gleichen Ergebnisstand und dann die nächste Sieggruppe und vermeidet Rematches möglichst.',
        ],
      },
      {
        title: 'Manuelle Änderungen',
        items: [
          'Namen derselben Runde einschließlich Freilos können gezogen werden.',
          'Begegnungen mit Eingabe und fertige Runden sind gesperrt.',
          'Neu auslosen und Löschen gehen nur ohne Ergebnisse.',
          'Mittlere Runden werden beim Löschen nicht neu nummeriert.',
        ],
      },
      {
        title: 'Runde drucken',
        text: [
          'Der Drucker-Button in den Aktionen einer Runde (für Zuschauer nicht sichtbar) öffnet das Menü „Drucken“ mit zwei Ansichten. Die Paarungsliste zeigt Zeit, Feld, Begegnungsnummer oder Gruppe, beide Seiten und das Format jeder Begegnung in großer Schrift und passt bei üblichen Runden auf eine Seite. Die Spielberichtsbögen geben jeder Begegnung einen eigenen Bogen mit Feld, Zeit, Runde, Gruppen- oder Turnierbaum-Kennzeichnung, den Gewinnsätzen und Punkten je Satz in den Begriffen der Sportart, leeren Feldern je Satz für beide Seiten, einem Siegerfeld und Unterschriftszeilen für beide Seiten und die Schiedsrichter; zwei Bögen passen auf eine A4-Seite, getrennt durch Schnittlinien; Begegnungen, die schon ein Ergebnis haben (eingetragene Ergebnisse, Ausgang oder kampflose Wertung), erhalten keinen Bogen. Sportarten mit einem einzigen Ergebnis, etwa Fußball, erhalten ein Feld für die Tore, Regeln ohne Ergebnis nur das Siegerfeld.',
          'Die Druckansicht hat keine App-Navigation und nutzt immer einen hellen Hintergrund. Sie öffnet den Druckdialog selbst und lässt sich auch am Bildschirm nutzen: Der Button „Drucken“ druckt erneut, die Links wechseln zwischen beiden Ansichten und „Zurück“ führt zu den Runden.',
        ],
      },
      {
        title: 'Laufende Begegnungen',
        items: [
          'Globales und Rundenlimit gelten gemeinsam.',
          'Niemand kann zweimal gleichzeitig spielen.',
          'Frühere offene Begegnungen blockieren spätere.',
          'Begonnene Ergebnisse haben Vorrang; unbekannte Plätze können nicht laufen.',
          'Folgerunden starten automatisch bei Bereitschaft und Kapazität.',
          'Jede laufende Begegnung speichert ihr Feld. Nach dem Abschluss wird das Feld für die nächste bereite Begegnung frei.',
        ],
      },
    ],
  },
  {
    slug: 'results-and-standings',
    title: 'Ergebnisse und Tabelle',
    summary: 'Gültige Eingaben, Wertung und Tie-Breaker.',
    sections: [
      {
        title: 'Gültige Ergebnisse',
        text: [
          'Beide Werte müssen numerisch, nichtnegativ und unterschiedlich sein. Sportregeln wie Mindestabstand werden nicht geprüft.',
          'Maximal erscheinen 2 × Gewinnsätze − 1 Zeilen; spätere Sätze nach der Entscheidung werden ignoriert.',
        ],
      },
      {
        title: 'Wertung',
        text: [
          'Fertige Begegnungen erzeugen Sieg, Niederlage, Sätze und Punkte. Gewertete Freilose erzeugen den bestmöglichen Sieg, die Gewinnsätze und die entsprechenden Punkte. Offene, unbekannte oder gelöschte Begegnungen zählen nicht.',
        ],
      },
      {
        title: 'Rangfolge',
        items: [
          'Mehr Siege',
          'Spätere Runde des letzten Verlusts; ohne Verlust vor allen mit Verlust',
          'Mehr gewonnene Sätze',
          'Weniger verlorene Sätze',
          'Mehr eigene Punkte',
          'Weniger gegnerische Punkte',
          'Name alphabetisch',
        ],
        note: 'Das ist die Standardreihenfolge. In den Turniereinstellungen kannst du die Kriterien ändern und direkten Vergleich, Satzdifferenz, Punktdifferenz, Anzahl Siege, Sonneborn-Berger und Rating ergänzen, außerdem Buchholz, Median-Buchholz und Gegnerleistung (siehe Tie-Breaker).',
      },
      {
        title: 'Sortierung',
        text: [
          'Spalten sind sortierbar, die Positionsnummer bleibt offiziell. (-n) zeigt weniger gewertete Ergebnisse. Zurückgezogene bleiben sichtbar.',
        ],
        links: [{ label: 'Tabelle öffnen', to: '/table' }],
      },
    ],
  },
  {
    slug: 'data-and-backups',
    title: 'Daten und Backups',
    summary: 'Lokale Speicherung, Synchronisierung, Import, Export und Löschen.',
    sections: [
      {
        title: 'Lokale Speicherung',
        text: [
          'Tourny speichert alles im localStorage. Tabs derselben URL synchronisieren sich; Geräte, Browserprofile, private Fenster, Produktion, Entwicklung und Vorschauen bleiben getrennt.',
        ],
        note: 'Gelöschte Websitedaten können das Turnier zerstören. Regelmäßig exportieren.',
      },
      {
        title: 'Read-only-Tab',
        text: [
          'Über das Schloss in der Kopfleiste lässt sich der aktuelle Tab als Read-only-Ansicht neu öffnen. Der Tab zeigt das Turnier dieses Browsers und folgt den Änderungen im Live-Tab, kann aber keine Turnierdaten ändern oder speichern, und der Lock kann danach nicht mehr entfernt werden. Zum Ändern nutze den Live-Tab. Der Read-only-Tab behält Lock und Anzeigemodi in seiner Adresse, auch nach dem Neuladen.',
          'Viewer über den lokalen Server sind automatisch schreibgeschützt. Lock und Dokumentation sind in jedem Read-only- oder Viewer-Tab ausgeblendet.',
        ],
      },
      {
        title: 'Anzeigemodi in Read-only',
        items: [
          'Die Lupe mit Plus aktiviert die große Ansicht. Schrift und Bedienelemente werden größer; auf großen Bildschirmen wird das Tablet-Layout mit ausklappbarer Navigation und ohne seitlichen Rand verwendet. Der Modus steht als focus=1 in der URL.',
          'Der Update-Kreisel aktiviert den automatischen Wechsel zwischen Tabelle und Runden alle 30 Sekunden. Der Modus steht als rotate=1 in der URL und kann mit focus=1 kombiniert werden.',
          'Nach 10 Sekunden ohne Interaktion zentriert die Read-only-Rundenansicht die erste aktuell laufende Begegnung. Jede Interaktion startet den Idle-Timer neu.',
          'Mit Zeitlimit pro Runde zeigt die große Ansicht den Countdown der aktuellen Runde groß oben in der Runde. Screenreader hören nicht jede Sekunde: Eine höfliche Meldung kommt nur bei 5 Minuten Rest, 1 Minute Rest und bei Zeitablauf.',
          'Alle gleichzeitig laufenden Runden werden in der Read-only-Rundenansicht in einer hervorgehobenen Card gruppiert.',
          'Im Browser-Fullscreen wird der Cursor nach 5 Sekunden Inaktivität ausgeblendet. Die Kopfleiste liegt über dem Inhalt und nimmt keinen Platz weg; sie erscheint am oberen Bildschirmrand und fährt kurz nach dem Verlassen wieder ein.',
          'Tooltips für die Icons erscheinen bei Hover und Tastaturfokus. Read-only-Anzeigen können direkt geteilt werden, zum Beispiel ?readonly=1&focus=1&rotate=1.',
        ],
      },
      {
        title: 'JSON-Export und -Import',
        text: [
          'Der Export enthält den vollständigen Stand im Format Version 2 und kann personenbezogene Daten enthalten. Der Import akzeptiert auch Exporte älterer Versionen (Format Version 1).',
          'Der Import prüft die Datei und fragt, ob sie als neues Turnier angelegt (die Vorgabe, das geöffnete Turnier bleibt wie es ist) oder das geöffnete Turnier ersetzen soll; Zusammenführen ist unmöglich. Das Ersetzen lässt sich mit „Rückgängig“ oder Strg+Z zurücknehmen, solange sich nichts anderes geändert hat. „Als neu importieren“ in der Turnierliste fügt eine Datei ohne Rückfrage als zusätzliches Turnier hinzu. Ungültige Dateien verändern nichts.',
        ],
      },
      {
        title: 'CSV-Import und -Export',
        text: [
          'Der Dialog zum Hinzufügen von Teilnehmenden importiert Namen aus einer CSV-Datei oder eingefügtem CSV-Text: „Text als CSV lesen“ ankreuzen (geschieht nach dem Auswählen einer Datei automatisch). Das Trennzeichen (Semikolon, Komma oder Tab) und eine optionale Kopfzeile (Name, Team, Mitglieder, Verein, Rating bzw. die englischen Entsprechungen) werden erkannt; Zellen dürfen in Anführungszeichen stehen und Trennzeichen, Anführungszeichen und Zeilenumbrüche enthalten. Dateien werden als UTF-16 (mit Byte Order Mark) oder UTF-8 gelesen, bei ungültigem UTF-8 als Windows-1252.',
          'Pflicht ist die Namensspalte; ohne Kopfzeile ist die erste Spalte der Name. Bei festen Teams listet eine Spalte „Mitglieder“ die Namen getrennt durch „|“ oder Zeilenumbrüche auf. Eine Spalte Rating, Elo, DWZ, LK oder Wertung (Dezimalkomma wird akzeptiert) wird als Rating der Person gespeichert; Zellen ohne gültige Zahl werden ohne Rating importiert und in der Vorschau gezählt. Spalten für den Verein werden nicht gespeichert und als ignoriert aufgeführt. Eine Vorschau zeigt, wie viele Einträge hinzugefügt werden, und warnt vor übersprungenen Zeilen ohne Namen, doppelten Namen und bereits vorhandenen Namen (sie werden trotzdem hinzugefügt); solange ein laufender Turnierbaum oder laufende Gruppen die Teilnehmerliste sperren, ist das Hinzufügen gesperrt.',
          'Der Button „CSV exportieren“ der Tabellenseite lädt die Rangliste wie angezeigt samt Tie-Breaker-Spalten herunter, der Button der Rundenseite alle Begegnungen mit Runde, Phase, Gruppe, Turnierbaum, Begegnung, Feld, beiden Seiten, den Punkten von A und B je Satz in getrennten Zahlenspalten, den gewonnenen Sätzen beider Seiten, einer Kampflos-Markierung mit Sieger und einer Zeile je Freilos. Der Tabellenexport ist die Teilnehmertabelle ohne einzelne Gruppentabellen. Dezimalzahlen haben in der deutschen Oberfläche ein Komma. Die Dateien nutzen das Semikolon als Trennzeichen und UTF-8 mit Byte Order Mark, damit Excel sie mit deutschen Einstellungen korrekt öffnet; in anderen Programmen beim Import das Semikolon wählen. Zellen, die mit =, +, - oder @ beginnen, erhalten ein führendes Apostroph, damit Tabellenkalkulationen sie nicht als Formel ausführen.',
        ],
      },
      {
        title: 'Alles löschen',
        text: [
          'Teilnehmende, Runden und Ergebnisse werden entfernt; Name, Typ, Spielfelder und Standard bleiben. Nur ein Export kann wiederherstellen.',
        ],
      },
    ],
  },
  {
    slug: 'offline-use',
    title: 'Installation und Offline-Nutzung',
    summary: 'Tourny als PWA für Veranstaltungen ohne Internet vorbereiten.',
    sections: [
      {
        title: 'Installieren',
        text: [
          'Nutze App installieren oder Zum Startbildschirm. Daten bleiben am Browserprofil und werden nicht online synchronisiert.',
        ],
      },
      {
        title: 'Vorbereiten',
        items: [
          'Tourny online vollständig laden.',
          'Optional installieren und JSON sichern.',
          'Netzwerk deaktivieren und Start testen.',
          'Für Updates online neu laden; Daten bleiben normalerweise erhalten.',
        ],
      },
    ],
  },
  {
    slug: 'limitations',
    title: 'Grenzen und Fehlerbehebung',
    summary:
      'Bekannte Grenzen von Tourny und was zu tun ist, wenn etwas nicht wie erwartet funktioniert.',
    sections: [
      {
        title: 'Formate und Regeln',
        items: [
          'Schweizer System (Standard, beschleunigt, Dänisch), Gruppen, einfaches und doppeltes KO sowie Platzierungsturnier lassen sich als Phasen kombinieren. Die niederländische FIDE-Paarung nach Punktgruppen ist nicht enthalten.',
          'Die Schweizer Paarung vermeidet Wiederholungen nur, wo es möglich ist: Hat eine Person bereits gegen alle übrigen gespielt, ist eine Wiederholung unvermeidbar. Die dänische Paarung erlaubt Wiederholungen bewusst.',
          'Sind Gruppen oder ein Turnierbaum die erste Phase, werden sie mit den aktuellen Teilnehmenden neu aufgebaut, solange keine Runde gestartet ist und kein Ergebnis vorliegt; danach stehen sie fest und die Teilnehmerliste ist gesperrt (auch für den CSV-Import). Bei einmal ausgelosten Teams ist Hinzufügen gesperrt, sobald eine Runde existiert. Hinter einer Schweizer Phase lassen sich Teilnehmende noch hinzufügen, nehmen aber nicht am Turnierbaum teil. Paarungen von Gruppen und Turnierbäumen lassen sich nicht neu auslosen oder tauschen.',
          'Begegnungen in Turnierbäumen brauchen immer einen Sieger und enden nie unentschieden. Unentschieden gibt es in Schweizer und Gruppenphasen, wenn Sportart und Wertung sie erlauben.',
          'Die Sportart ist gesperrt, sobald eine Runde existiert; eine nicht gestartete Schweizer Runde muss zuerst gelöscht werden, und nur ein noch neu aufbaubarer Turnierbaum oder Gruppen als erste Phase folgen einer neuen Sportart. Der Teammodus ist gesperrt, sobald eine Runde gestartet ist. Jede Runde neue Teams auszulosen geht nur, wenn alle Phasen Schweizer System sind; Teams haben 2 bis 16 Personen.',
          'Satzabstände und Höchstwerte (zum Beispiel zwei Punkte Vorsprung) werden nicht geprüft. Ergebnisse müssen nicht negativ und verschieden sein, es sei denn, die Wertung erlaubt ein Unentschieden; die Prüfung der Darts-Legs ist die einzige sportspezifische Validierung.',
          'Tie-Breaker sind einstellbar, der direkte Vergleich wird aber nur einmal angewendet: Trennt die Mini-Tabelle nur einen Teil der Gleichplatzierten, entscheidet für den Rest der nächste Tie-Breaker, zuletzt der Name.',
          'Bereiche: 1 bis 64 Spielfelder, 1 bis 99 Gewinnsätze, ein Turniername mit höchstens 80 Zeichen, höchstens 26 Gruppen. Importierte Dateien werden gegen Obergrenzen geprüft, zum Beispiel 10.000 Teilnehmende.',
        ],
      },
      {
        title: 'Daten, Konten und Sicherungen',
        items: [
          'Es gibt keine Konten, Rollen oder Cloud-Datenbank. Alle Daten liegen im localStorage eines Browserprofils. Andere Geräte, Browser, Profile, private Fenster und andere Adressen (Live-Version, lokaler Host, Vorschauen) haben eigene, getrennte Daten.',
          'Tourny legt keine Sicherungen für dich an. Exportiere regelmäßig JSON: „JSON importieren“ in den Einstellungen fragt immer, ob die Datei als neues Turnier importiert oder das aktive ersetzt werden soll; zusammenführen geht nicht. „Als neu importieren“ in der Turnierliste legt eine Datei als zusätzliches Turnier an.',
          'Der Speicher eines Browsers ist begrenzt. Schlägt das Speichern fehl, erscheint die Warnung „Deine Änderungen werden nicht gespeichert“: Exportiere das Turnier und lösche alte Turniere, die du nicht mehr brauchst.',
          'Rückgängig merkt sich die letzten 20 destruktiven Aktionen (zum Beispiel Löschen, Zurückziehen, Teilnehmende gemischt oder umsortiert, neu auslosen, Teams auslosen, Einstellungen speichern, Import). Der Verlauf liegt nur im Arbeitsspeicher, endet mit jeder anderen Änderung wie einem Ergebnis und ist nach einem Neuladen weg.',
          'Exporte sind JSON (vollständige Sicherung), CSV (Tabelle oder alle Begegnungen) und die Druckansicht einer Runde. Einen eigenen PDF-Export gibt es nicht, und der CSV-Import fügt nur Teilnehmende hinzu; Ergebnisse lassen sich nicht importieren. Exportdateien enthalten keine registrierten Handys und keine Nachrichten.',
        ],
      },
      {
        title: 'Live-Freigabe, Zuschauende und Handys',
        items: [
          'Live-Freigabe, der QR-Code für Zuschauende und Meldungen der Spieler brauchen den lokalen Netzwerk-Server (Startskript, siehe README). Mit ihm hat die Turnierleitung in der Navigation die Seite Teilen, die die Zuschaueradresse und ihren QR-Code zeigt. Die Live-Version im Browser und die installierte App arbeiten eigenständig und synchronisieren keine Geräte.',
          'Es gibt nur eine Seite der Turnierleitung, unter localhost auf dem Turnierrechner; von anderen Geräten ist sie nicht erreichbar. Zuschauende sind schreibgeschützt und können nichts ändern.',
          'Die Seite der Turnierleitung muss geöffnet bleiben: Sie veröffentlicht jede Änderung und wiederholt die Veröffentlichung alle 5 Sekunden. Der Server hält nur den letzten Stand im Arbeitsspeicher und vergisst ihn beim Beenden; das Turnier bleibt im Browser der Turnierleitung.',
          'Die Verbindung im lokalen Netz ist einfaches HTTP und nicht verschlüsselt. Nutze ein passwortgeschütztes Netz oder einen eigenen Hotspot. Deshalb lässt sich die App auf Zuschauer-Geräten und Handys von dieser Adresse nicht installieren oder offline nutzen.',
          'Der Host bedient bis zu 200 Zuschauende gleichzeitig; weitere werden abgewiesen und versuchen es mit wachsendem Abstand erneut. Ein veröffentlichtes Turnier darf höchstens 8 MB groß sein.',
          'Zuschauende berechnen den Rundencountdown mit der Uhr ihres eigenen Geräts, die Uhren sollten also richtig gehen.',
          'Meldungen der Spieler brauchen zusätzlich Handys im selben Netz, einen aktuellen Browser (Chrome 110, Safari oder iOS 16, Firefox 115 oder neuer) und die geöffnete Seite der Turnierleitung. Handys bekommen keine Systembenachrichtigungen, Nachrichten an Spieler haben höchstens 280 Zeichen, die neuesten 200 bleiben erhalten.',
        ],
      },
      {
        title: 'Browser und Offline-Nutzung',
        items: [
          'Tourny setzt auf weit verbreitete Browserfunktionen und nutzt die Popover-API ohne Polyfill. Verwende daher eine aktuelle Version von Chrome, Edge, Firefox oder Safari.',
          'Offline-Nutzung braucht einmaliges vollständiges Laden bei bestehender Verbindung. Updates kommen mit einem Neuladen bei Verbindung; die Daten bleiben im Browser.',
          'Die Live-Daten des lokalen Hosts werden nie zwischengespeichert: Ohne Verbindung zum Host zeigen Zuschauende den zuletzt empfangenen Stand, bis die Verbindung zurück ist.',
        ],
      },
      {
        title: 'Eine Begegnung startet oder endet nicht',
        text: [
          'Eine Begegnung bleibt bei fehlenden oder gleichen Werten oder unerreichter Zielzahl offen. Ohne Start der Runde, ohne freie Spielfelder, bei früherem offenem Spiel oder unbekanntem Platz läuft sie nicht. Prüfe das globale Spielfeldlimit und das der Runde.',
        ],
      },
      {
        title: 'Daten scheinen verloren',
        items: [
          'Prüfe, ob du dieselbe Adresse, denselben Browser und dasselbe Profil wie zuvor nutzt (zum Beispiel sind localhost:8080 und die Live-Version verschieden) und kein privates Fenster.',
          'Öffne die Turnierliste: Das Turnier kann dort unter anderem Namen gespeichert sein, oder ein anderes ist aktiv.',
          'Das Löschen von Websitedaten löscht das Turnier. Stelle den letzten JSON-Export per Import wieder her.',
          'Wird die Warnung „Deine Änderungen werden nicht gespeichert“ angezeigt, exportiere sofort, schaffe Platz und lade erst danach neu.',
        ],
      },
      {
        title: 'Handys oder Zuschauende können sich nicht verbinden',
        items: [
          'Nutze die vom Startskript ausgegebene Zuschaueradresse, nicht localhost. Alle Geräte müssen im selben Netz (WLAN oder Hotspot) sein, und die Firewall muss den Port erlauben. Manche Gastnetze trennen Geräte voneinander.',
          'Nach einem Netzwechsel oder Neustart kann der Laptop eine neue Adresse haben: Starte das Skript erneut. Bei VPN oder mehreren Adaptern setze TOURNY_VIEWER_URL ausdrücklich.',
          'Die Adresse muss mit http:// beginnen, nicht mit https://.',
          'Unter Linux ist Docker 28 oder neuer nötig, damit der Port der Turnierleitung nicht aus dem Netz erreichbar ist.',
        ],
      },
      {
        title: 'Zuschauende aktualisieren nicht',
        items: [
          'Die Kopfzeile der Turnierleitung zeigt „Live-Verbindung aktiv“ oder „Nicht live — erneuter Verbindungsversuch“. Ist sie nicht live, prüfe, ob der Host noch läuft und die Seite der Turnierleitung offen ist; sie veröffentlicht nach wenigen Sekunden erneut.',
          'Lade die Zuschauerseite neu. Wurde ein Zuschauer abgewiesen, weil der Host voll war, verbindet er sich nach einer Weile von selbst neu.',
          'Nach einem Neustart des Hosts zeigen die Zuschauenden wieder Daten, sobald die Seite der Turnierleitung veröffentlicht hat (nach etwa 5 Sekunden).',
        ],
      },
      {
        title: 'Ein QR-Code funktioniert nicht',
        items: [
          'Ein Registrierungscode gilt einmal und nur 10 Minuten, solange er angezeigt wird. Nimm „Neuer Code“, wenn er abgelaufen oder benutzt ist.',
          'Eine neue Registrierung ersetzt das zuvor registrierte Handy. Kann ein Spieler nicht melden, prüfe die Seite Registrierung und ob Meldungen eingeschaltet sind.',
          'Handys müssen die Zuschaueradresse erreichen, es gelten also dieselben Hinweise wie für Zuschauende.',
        ],
      },
    ],
  },
  {
    slug: 'version-history',
    title: 'Versionshistorie',
    summary: 'Veröffentlichte Versionen und die enthaltenen Änderungen.',
    sections: [
      {
        title: 'v5.3.1',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: [
              'Nicht gespeicherte Änderungen gehen nicht mehr stillschweigend verloren: Hat die Einstellungsseite (auch die eines gespeicherten Turniers) oder der Phasen-Editor der Rundenseite Änderungen, fragt das Verlassen über die Navigation, die Kopfzeile, den „Zurück“-Knopf oder den Zurück-Knopf des Browsers „Änderungen verwerfen?“ mit „Verwerfen“ und „Weiter bearbeiten“; beim Schließen oder Neuladen des Tabs erscheint die Warnung des Browsers. „Speichern“ und „Abbrechen“ verlassen die Seite ohne Rückfrage, und direkt nach dem Öffnen oder Speichern wird nichts gefragt.',
              'Escape schließt den Phasen-Editor jetzt wie „Abbrechen“ (und fragt vorher nach, wenn es Änderungen gibt).',
              'Beim Verlassen der Einstellungen mit dem Zurück-Knopf des Browsers kehrt der Tastaturfokus jetzt zu dem Element zurück, das sie geöffnet hat, wie bei den Knöpfen der Seite.',
              'Die Dokumentation der Standardpunkte pro Satz nennt jetzt, dass Badminton 15 verwendet.',
            ],
          },
        ],
      },
      {
        title: 'v5.3.0',
        subsections: [
          {
            title: 'Neue Funktionen',
            items: [
              'Die Einstellungen sind jetzt eine eigene Seite statt eines schmalen Menüs am Rand: Sie öffnen sich im normalen Layout mit Kopfzeile und Navigation, in breiten Karten für Allgemein, Zeitplan und Meldungen, Sport und Wertung, Tie-Breaker, Teams (nur bei Teamturnieren) und Daten (Export, Import und „Alles löschen“, vom unteren Ende des Menüs hierher verschoben). Auf breiten Bildschirmen springt eine Linkliste links zu einer Karte, auf schmalen Bildschirmen und Handys stehen die Karten in einer Spalte darunter. „Speichern“ und „Abbrechen“ bleiben beim Scrollen in einer Leiste am unteren Fensterrand, und die Seite hat neben dem Knopf in der Kopfzeile einen eigenen „Zurück“-Knopf. Speichern, der Hinweis auf zwischenzeitlich geänderte Einstellungen und die Einstellungen nicht geöffneter Turniere funktionieren wie bisher.',
              'Weil die Einstellungen eine Seite sind, schließt Escape sie nicht mehr (es schließt weiterhin die Rückfragen, die darüber aufgehen, etwa die zum Importieren einer Datei); „Abbrechen“, „Zurück“ und der Einstellungsknopf in der Kopfzeile verlassen die Seite ohne Speichern. Beim Öffnen springt der Tastaturfokus auf die Überschrift der Seite, und beim Verlassen kehrt er zu dem Element zurück, das sie geöffnet hat.',
            ],
          },
        ],
      },
      {
        title: 'v5.2.0',
        subsections: [
          {
            title: 'Neue Funktionen',
            items: [
              'Die Phasen werden jetzt auf der Rundenseite statt in den Einstellungen festgelegt: Ein Bereich „Phasen“ oben listet sie auf, „Phasen bearbeiten“ öffnet die Phasenkarten (Phasen hinzufügen, entfernen und verschieben, Modus, wer startet, eigenes Spielformat und Tie-Breaker), „Phasen speichern“ übernimmt sie, „Abbrechen“ verwirft die Änderungen. Das Speichern funktioniert genau wie vorher in den Einstellungen: Gestartete Phasen bleiben gesperrt, Runden, Teams und Rückgängig verhalten sich gleich. Die Einstellungsseite und die Einstellungen eines gespeicherten Turniers zeigen die Phasen nicht mehr und lassen sie unverändert; nur beim geöffneten Turnier werden die Phasen auf seiner Rundenseite bearbeitet. Zuschauer und Handys bekommen keine Bearbeitungselemente.',
            ],
          },
        ],
      },
      {
        title: 'v5.1.1',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: [
              'Badminton startet jetzt mit dem aktuellen Standard von 15 Punkten pro Satz (weiterhin Gewinnsätze bis 2) statt mit 21, wenn du die Sportart für ein neues Turnier wählst oder zu ihr wechselst; bestehende Turniere und Sicherungen behalten die gespeicherten Punkte.',
            ],
          },
        ],
      },
      {
        title: 'v5.1.0',
        subsections: [
          {
            title: 'Neue Funktionen',
            items: [
              'Selbstanmeldung per QR-Code: Mit dem lokalen Netzwerkserver zeigen die Seite Registrierung und die große Registrierungsansicht einen QR-Code samt Link für das ganze Turnier, getrennt von den einmaligen Codes einzelner Spieler. Spieler scannen ihn mit dem Handy, tippen ihren Namen (bei festen Teams den Teamnamen und optional die Mitglieder, eines pro Zeile) und werden wie bei „Spieler hinzufügen“ als eingecheckt in die Tabelle aufgenommen; das Handy ist sofort registriert und kann, wenn Spieler Ergebnisse melden dürfen, ohne zweiten Scan melden (sonst sagt es, dass die Ergebnismeldung ausgeschaltet ist). Es gelten dieselben Regeln wie beim Hinzufügen von Hand: Namen werden gekürzt, ein leerer oder schon vergebener Name (ohne Beachtung der Groß-/Kleinschreibung) wird abgelehnt, Namen dürfen 80 Zeichen haben, ein Team 20 Mitglieder. Die neue Einstellung „Selbstanmeldung per QR“ ist standardmäßig an, auch für Turniere und Sicherungen früherer Versionen. Angemeldet wird nur vor dem Start der ersten Runde und solange ein Turnierbaum oder Gruppen noch Teilnehmende aufnehmen können; danach oder bei ausgeschalteter Einstellung sagt das Handy es freundlich. Jedes Handy kann pro Turnier 3 Personen anmelden; diese Grenze dient nur der Fairness, weil das Handy seine Kennung selbst wählt. Die echten Grenzen setzt der Server: höchstens 20 Versuche pro Minute je Netzwerkadresse, 120 pro Minute insgesamt, 10 offene Anmeldungen je Netzwerkadresse und Turnier (eine beantwortete gibt ihren Platz frei; gegen Namensfluten von einem Gerät; Handys, die eine Adresse teilen, etwa hinter einem Gateway, zählen solange sie warten zusammen) und 500 gleichzeitig gemerkte Anmeldungen (beantwortete zählen noch 5 Minuten mit). Wer im WLAN den Link hat, kann sich anmelden; schalte die Einstellung aus, wenn das nicht gewünscht ist. Namen ohne sichtbare Zeichen oder die sich nur durch unsichtbare Zeichen unterscheiden, gelten als leer bzw. vergeben. Das Formular ist barrierefrei: Das Feld für den Teamnamen schaltet die Browser-Vorschläge aus, eine Fehlermeldung ist mit dem Feld verknüpft, und nach erfolgreicher Anmeldung springt der Fokus auf die Bestätigung.',
              'Anmeldungen bestätigen: Die neue Einstellung „Anmeldungen bestätigen“ (standardmäßig aus) hält jede Selbstanmeldung zurück, bis die Turnierleitung entscheidet. Die Seite Registrierung listet die wartenden Anmeldungen mit Name (und Mitgliedern) und den Knöpfen Annehmen und Ablehnen, mit einer Anzahl in der Überschrift; auch der Eintrag Registrierung in der Navigation zeigt die Anzahl, und Screenreader erfahren, wenn eine Anmeldung eintrifft. Das Handy sagt, dass es auf die Bestätigung wartet, und fragt weiter, bis die Antwort kommt: Die 45 Sekunden, die für sofort aufgenommene Anmeldungen gelten, zählen hier nicht, der Server behält eine solche Anmeldung eine Stunde (höchstens 100 warten gleichzeitig, viele wartende Anmeldungen können diese Plätze also belegen, bis du entscheidest oder die Stunde vorbei ist), danach verschwindet der Eintrag aus der Liste, und das Handy erfährt, dass niemand geantwortet hat; die Person muss sich dann neu anmelden. Ein Handy, das währenddessen neu geladen wird, wartet auf dieselbe Anmeldung weiter, und eine Anmeldung, die du angenommen hast, wird kein zweites Mal aufgenommen, wenn sie noch einmal eintrifft. Wie lange eine Anmeldung noch wartet, wird nach den Angaben des Servers gezählt, eine falsch gehende Uhr deines Computers schadet also nicht; das Handy merkt sich seine wartende Anmeldung pro Turnier. Hatte das Handy beim Annehmen schon aufgegeben oder der Server die Anmeldung vorher beantwortet, sagt die Meldung es. Annehmen nimmt die Person wie „Spieler hinzufügen“ auf und registriert das Handy sofort; Ablehnen sagt dem Handy freundlich Bescheid. Beim Annehmen werden die Regeln erneut geprüft (ein inzwischen vergebener Name wird abgelehnt und dir angezeigt), und eine Anmeldung, die eine Regel verletzt, etwa mit leerem oder vergebenem Namen, wird sofort abgelehnt, ohne dich zu fragen. Die Warteliste liegt im Browser der Turnierleitung und wird nach einem Neuladen vom Server neu aufgebaut.',
              'Nachmeldung: Die neue Einstellung „Nachmeldung nach dem Start erlauben“ (standardmäßig aus) hält die Selbstanmeldung auch nach dem Start der ersten Runde offen, aber nur mit Bestätigung der Turnierleitung, egal was „Anmeldungen bestätigen“ sagt. Wer angenommen wird, kommt genau wie bei „Spieler hinzufügen“ in einem laufenden Turnier dazu: In einer Schweizer Phase spielt die Person ab der nächsten erstellten Runde mit, noch ohne Ergebnisse, sie stehen am Ende der Rangliste und können sofort ein Freilos bekommen, wenn die Spielerzahl ungerade ist, und bereits gepaarte Runden behalten ihre Paarungen („Paarungen neu berechnen“ einer noch nicht gestarteten Runde bezieht die Person ein); ein Turnierbaum oder Gruppen, die schon laufen, können niemanden mehr aufnehmen, dann sagt das Handy, dass die Anmeldung geschlossen ist, und das Einchecken ist nach dem Start vorbei. Das Handy sagt, dass das Turnier schon begonnen hat und die Turnierleitung bestätigen muss.',
            ],
          },
          {
            title: 'Fehlerbehebungen',
            items: [
              'Wer in einer laufenden Schweizer Phase hinzugefügt wird (mit „Spieler hinzufügen“, per CSV-Import oder durch Nachmeldung per QR-Code), wird jetzt ab der nächsten Runde gepaart, die gepaart wird: Vorher stand die Person in der Tabelle, bekam aber nie einen Gegner oder ein Freilos, und die Runde zeigte stattdessen einen leeren Platz.',
            ],
          },
        ],
      },
      {
        title: 'v5.0.0',
        subsections: [
          {
            title: 'Neue Funktionen',
            items: [
              'Spieler-Selbsteintragung: Mit dem lokalen Netzwerkserver listet die neue Seite „Registrierung“ der Turnierleitung alle Spieler oder Teams mit ihrem Registrierungsstatus auf und zeigt einen einmaligen QR-Code samt Link, gültig, solange er angezeigt wird, höchstens 10 Minuten, mit dem ein Handy für sie registriert wird; Codes lassen sich erneuern und Registrierungen widerrufen, und das Löschen eines Teilnehmers oder aller Daten oder das Ersetzen des Turniers durch eine andere Datei widerruft die betroffenen Handys dauerhaft, auch wenn es rückgängig gemacht wird. Die neue Einstellung „Spieler können Ergebnisse melden“ (standardmäßig aus) schaltet die Registrierung ein. Das Scannen öffnet eine Seite für das Handy (der Code verschwindet sofort aus der Adresszeile), die es registriert, die Registrierung pro Turnier in diesem Browser speichert, anzeigt, als wer und für welches Turnier es registriert ist und ob es verbunden ist, benutzte oder abgelaufene Codes, ein anderes geöffnetes Turnier und die ausgeschaltete Selbsteintragung erklärt und das Handy wieder abmelden kann; das Auslosen von Teams beendet auch die Registrierungen der ersetzten Personen. Auf derselben Seite sieht der Spieler das aktuelle und das nächste Spiel (Gegner, Feld, Beginn) und die eigenen bisherigen Spiele und trägt das Ergebnis passend zu den Wertungsregeln der Sportart ein (Sätze mit Punkten, Satzsieger, ein Gesamtergebnis oder Sieg/Unentschieden/Niederlage), immer mit der eigenen Seite zuerst und geprüft wie bei der Turnierleitung; gesendet wird erst nach einem zweiten Schritt zur Kontrolle. Die Gegenseite bestätigt oder korrigiert (eine Korrektur mit denselben Werten wie die erste Meldung gilt als Bestätigung), eine Korrektur wird angenommen oder abgelehnt, und klare Texte sagen, ob auf die Gegenseite gewartet wird, das Ergebnis gilt, die Meldung verworfen wurde oder das Spiel gesperrt ist und beide zur Turnierleitung gehen sollen. Ohne Verbindung behält das Handy die neueste Eingabe eines Spiels, sendet sie von selbst erneut und verwirft sie, wenn sich das Spiel inzwischen geändert hat. Lehnt der Rechner der Turnierleitung eine Eingabe ab, die der Server schon angenommen hatte (ungültige Eingabe, Selbsteintragung inzwischen ausgeschaltet, Spiel gesperrt oder mit Ergebnis, Meldung der Gegenseite geändert), sendet das Handy sie nicht weiter, sagt dem Spieler den Grund und den nächsten Schritt (zur Turnierleitung gehen oder den aktuellen Stand ansehen und es erneut versuchen); im privaten Teil des Turniers bleiben nur die neuesten Ablehnungen (5 pro Person, 200 insgesamt), die einer gelöschten teilnehmenden Person werden entfernt, und sie erreichen weder Zuschauer noch exportierte Dateien.',
              'Vorrecht der Turnierleitung bei Spieler-Meldungen: Jede Begegnung auf der Rundenseite der Organisation zeigt ihren Meldestand (gemeldet, korrigiert, bestätigt, Konflikt, gesperrt) und öffnet einen Dialog mit den gemeldeten Werten, dem Verlauf, wer wann was getan hat, und Knöpfen zum Sperren, Entsperren und Verwerfen einer Meldung. Ein Konflikt (abgelehnte Korrektur oder ein vereinbartes Ergebnis, das nicht gespeichert werden konnte) ist endgültig: Er lässt sich weder entsperren noch verwerfen, die Turnierleitung muss ihn prüfen und das Ergebnis eintragen, und wird dieses wieder entfernt, ist der Konflikt wieder da. Ein von der Turnierleitung eingetragenes Ergebnis gilt immer, auch nach einer Bestätigung. Diese Aktionen beenden den Rückgängig-Verlauf, damit das Rückgängigmachen einer früheren Änderung keine aufgehobene Sperre oder verworfene Meldung zurückbringt. In den Einstellungen gibt es neben dem Schalter für Spieler-Meldungen ein optionales „Zeitlimit für Meldungen (Minuten)“.',
              'Benachrichtigungen zu Spieler-Meldungen: Eine Glocke in der Kopfzeile der Turnierleitung öffnet einen Posteingang mit den offenen Konflikten, die bleiben, bis das Ergebnis eingetragen ist, und mit den letzten Bestätigungen, angenommenen Korrekturen und überfälligen Meldungen, jeweils mit Sprung zur Begegnung. Neue erscheinen auch als Einblendung (Konflikte bleiben stehen, bis sie ausgeblendet oder geklärt sind), ein Neuladen meldet alte nicht erneut, und auf dem Turniercomputer lassen sich Systembenachrichtigungen für die Zeit einschalten, in der das Fenster im Hintergrund ist, auch bei mehreren Tabs nur einmal. Die Seite am Handy zeigt einen Hinweis, wenn die Gegenseite ein Ergebnis gemeldet oder korrigiert hat oder man zur Turnierleitung gehen soll, zählt ihn im Tab-Titel und vibriert, wo der Browser das erlaubt; Handys bekommen keine Systembenachrichtigungen, deshalb muss die Seite geöffnet bleiben.',
              'Zeitlimit für Meldungen der Spieler: Mit einem „Zeitlimit für Meldungen (Minuten)“ erscheint eine Meldung oder Korrektur, die die Gegenseite nicht rechtzeitig beantwortet, einmal als überfällig in den Benachrichtigungen der Turnierleitung, und das Handy dieser Seite zeigt eine Erinnerung. Die Zeit zählt ab Eingang der Eingabe, auch nach einem Neuladen; bei mehreren Tabs prüft einer davon, und was sich rückgängig machen ließ, bleibt es.',
              'Nachrichten an Spieler: Die Turnierleitung schickt eine kurze reine Textnachricht (bis 280 Zeichen, mit Vorlagen) an ein registriertes Handy, aus der Teilnehmertabelle, von der Seite Registrierung oder aus einer Begegnung, dort an beide Seiten. Das Handy zeigt sie als Dialog, sagt sie an, zählt sie im Tab-Titel, vibriert, wo der Browser es erlaubt, und bestätigt sie mit „Gelesen“; während der Eingabe erscheint nur ein Hinweis. Die Turnierleitung sieht, ob sie gelesen oder zugestellt wurde oder das Handy nicht verbunden ist; ein Handy ohne Verbindung bekommt sie beim Wiederverbinden. Nachrichten erreichen weder Zuschauer noch exportierte Dateien, und Rückgängig entfernt sie weder noch sendet es sie erneut.',
              'Große Registrierungsansicht für Beamer oder Tablet: „QR-Codes präsentieren“ auf der Seite Registrierung und bei eingeschalteter Selbsteintragung auf der Seite Runden öffnet eine Vollbildansicht über der aktuellen Seite, die Namen und einen großen QR-Code der gewählten Person oder des Teams zeigt, nie mehr als einen Code. Sie bestätigt einen erfolgreichen Scan, springt auf Wunsch oder, falls eingeschaltet, von selbst zur nächsten Person ohne Handy und macht einen Code ungültig, sobald er nicht mehr gezeigt wird.',
              'Zeitlimit pro Runde: Die neue optionale Einstellung „Zeitlimit pro Runde (Minuten)“ zeigt für die aktuelle Runde einen Countdown (mm:ss) ab Rundenstart, groß im Presenter und kompakt auf der Rundenseite der Organisation; nach Ablauf erscheint „Zeit abgelaufen“ mit der Überziehung in einer ruhigen Farbe ohne Blinken. Zuschauende berechnen denselben Countdown aus der Startzeit mit ihrer eigenen Uhr, die Organisation kann pro Klick 5 Minuten hinzufügen, und Screenreader erhalten nur bei 5 Minuten Rest, 1 Minute Rest und Zeitablauf eine höfliche Ansage.',
              'Druckbare Paarungslisten und Spielberichtsbögen: Das neue Menü „Drucken“ in den Aktionen einer Runde (nur für Organisierende) öffnet eine Druckansicht dieser Runde ohne App-Layout auf hellem Hintergrund und startet den Druckdialog: Die Paarungsliste zeigt Zeit, Feld, Begegnungsnummer oder Gruppe, beide Seiten und das Format in großer Schrift, die Spielberichtsbögen je Begegnung einen Bogen mit Feld, Zeit, Runde, Gruppen- oder Turnierbaum-Kennzeichnung, dem Format (Gewinnsätze und Punkte je Satz in den Begriffen der Sportart), leeren Feldern je Satz für beide Seiten, einem Siegerfeld und Unterschriftszeilen für beide Seiten und die Schiedsrichter, zwei Bögen pro A4-Seite mit Schnittlinien, und kein Bogen für Begegnungen, die schon ein Ergebnis haben. Die Druckansicht funktioniert auch am Bildschirm mit einem Druck-Button und einer Umschaltung zwischen beiden Ansichten.',
              'Check-in vor dem Start: Die neue Turniereinstellung „Check-in vor dem Start“ (standardmäßig aus) zeigt vor dem Start auf der Tabellenseite pro Teilnehmenden einen Check-in-Schalter, einen Zähler („3 von 8 eingecheckt“) und Buttons, um alle einzuchecken oder zurückzusetzen. Beim Start der ersten Runde oder des Turnierbaums wird gefragt, ob alle, die nicht eingecheckt sind, zurückgezogen werden sollen; der geplante automatische Start zieht sie ohne Rückfrage zurück, außer es blieben weniger als zwei Teilnehmende (dann wird niemand zurückgezogen, und der manuelle Start bietet an, mit allen zu starten). Turnierbäume werden neu erstellt und kampflose Wertungen wie bei jedem Rückzug vergeben; Rückzüge und Start lassen sich gemeinsam rückgängig machen.',
              'Rating und Setzen nach Rating: Jede Person kann ein optionales Rating haben (Elo, DWZ, LK oder eine beliebige Zahl), im Bearbeitungsmodus der Tabelle eingetragen oder aus einer Spalte Rating, Elo, DWZ, LK oder Wertung einer CSV-Datei importiert. Der neue Button „Nach Rating setzen“ sortiert die Setzliste nach Rating (Teilnehmende ohne Rating bleiben in ihrer Reihenfolge am Ende), beachtet die Sperre der Setzliste und lässt sich rückgängig machen; die neue Einstellung „Rating-Richtung“ legt fest, ob hohe (Standard) oder niedrige Ratings, wie bei der deutschen LK, stark sind. Die Tabelle zeigt eine Spalte Rating, sobald jemand ein Rating hat (auch im CSV-Export), und der neue Tie-Breaker Rating reiht gleiche Matchpunkte nach Rating, ohne Rating zuletzt.',
              'Schweizer Phasen können ihre Rundenzahl planen: Die Phaseneinstellungen schlagen ⌈log₂ N⌉ Runden mit dem Button „Vorschlag übernehmen“ vor, und mit geplanter Rundenzahl ist die Phase nach der letzten Runde abgeschlossen (kein weiterer „Runde erstellen“-Button, die nächste Phase kann starten), Runden, Presenter und Zuschauer-Ansicht zeigen „Runde x von y“, und die Zahl lässt sich später erhöhen, aber nicht unter die vorhandenen Runden senken; Phasen ohne geplante Rundenzahl bleiben wie bisher offen.',
              'Seitenausgleich für Schweizer Phasen: Die neue Phaseneinstellung „Seiten ausgleichen (z. B. Weiß/Schwarz)“ (standardmäßig aus) weist nach der Paarung pro Begegnung Seite A oder B zu, ohne zu ändern, wer gegen wen spielt, auch in beschleunigten und dänischen Phasen und in Runde 1 (abwechselnd nach Setzposition): Wer bisher seltener A hatte, bekommt A, niemand bekommt dreimal hintereinander dieselbe Seite, wenn es vermeidbar ist, sonst wechselt die Seite gegenüber der letzten Runde und die von der Paarung zuerst genannte (in der Regel besser platzierte) Person bekommt A; Freilose und kampflose Wertungen zählen nicht. Die Spielhistorie einer Person zeigt pro Runde die Seite und die Differenz A minus B. Die optionale Dutch/FIDE-Paarung nach Punktgruppen gehört nicht dazu.',
              'Neue Tie-Breaker für die einstellbare Rangliste: direkter Vergleich (Mini-Tabelle der Spiele unter genau den Gleichplatzierten, als ganze Gruppe bewertet, damit auch Dreiergleichstände stimmig bleiben), Satzdifferenz, Punktedifferenz, Anzahl Siege und Sonneborn-Berger (Matchpunkte besiegter Gegner plus die Hälfte der unentschiedenen; ein Freilos zählt 0).',
              'Die Namen der Tie-Breaker richten sich nach der Sportart: Die Einstellungen des Turniers und jeder Phase nennen je nach gewählter Sportart Satz-, Tor-, Map-, Frame- oder Legdifferenz (sowie die gewonnenen und verlorenen Sätze, Tore, Maps, Frames oder Legs), auch schon vor dem Speichern und für nicht geöffnete Turniere.',
              'Kampflose Ergebnisse („kampflos“): Der neue Flaggen-Button einer offenen Begegnung wertet sie für eine Seite. Das zählt als Sieg mit dem Mindest-Siegergebnis der Sportart (alle nötigen Spiele, zum Beispiel 21:0 je Satz; 3:0 Tore im Fußball; bei Sportarten ohne Ergebnis nur ein Sieg) und ist in Runden, Historie, Turnierbaum und Presenter mit „kampflos“ gekennzeichnet; der Zurück-Button daneben nimmt die Wertung zurück. Zieht sich jemand zurück, werden seine offenen Begegnungen, auch in späteren Runden und in Turnierbaum-Spielen sobald beide Seiten feststehen, automatisch für die Gegner gewertet (in den Einstellungen abschaltbar) und beim Rückgängigmachen des Rückzugs wieder zurückgenommen; in Turnierbäumen kommt der Sieger weiter. Begegnungen mit ausgelosten Team-Aufstellungen und Begegnungen, in denen beide Seiten zurückgezogen sind, bleiben offen; eine zurückgenommene automatische Wertung wird nicht erneut vergeben. In Schweizer Phasen werden nur gestartete Runden gewertet, damit geplante Runden neu gepaart werden können; in einem laufenden Turnier werden offene Begegnungen früher zurückgezogener Teilnehmender mit der nächsten Änderung gewertet.',
              'CSV-Import und -Export: Der Dialog zum Hinzufügen von Teilnehmenden liest Namen aus einer CSV-Datei oder eingefügtem CSV-Text (Spalten Name und bei festen Teams Mitglieder, getrennt durch „|“; Trennzeichen Semikolon, Komma oder Tab, optionale Kopfzeile auf Englisch oder Deutsch, Anführungszeichen in Zellen, UTF-16, UTF-8 oder Windows-1252) und zeigt vor dem Hinzufügen eine Vorschau mit der Anzahl der Einträge und Hinweisen zu übersprungenen Zeilen, doppelten Namen und ignorierten Spalten (der Verein wird nicht gespeichert; eine Rating-Spalte wird als Rating übernommen); die Sperre laufender Turnierbäume und Gruppen wird beachtet. Auf den Seiten Tabelle und Runden exportiert der Button „CSV exportieren“ die Rangliste wie angezeigt (mit den Tie-Breaker-Spalten) oder alle Begegnungen (Runde, Phase, Gruppe, Turnierbaum, Begegnung, Feld, beide Seiten, Punkte jedes Satzes, Ergebnis, kampflos mit Sieger und Freilose; der Tabellenexport ist die Teilnehmertabelle ohne einzelne Gruppentabellen) als Semikolon-getrennte UTF-8-Datei mit Byte Order Mark, die Excel korrekt öffnet (Ergebnisse und Punkte stehen als Zahlen in eigenen Spalten, Dezimalzahlen mit Komma); Zellen, die mit =, +, - oder @ beginnen, werden gegen Formel-Injection entschärft.',
              'Die Einstellungen jedes Turniers in der Turnierliste lassen sich jetzt mit dem neuen Einstellungen-Button seiner Zeile öffnen und speichern, ohne das Turnier zu öffnen: Die Sperren von Sportart und Phasen richten sich nach diesem Turnier, Importieren und „Alles löschen“ gibt es nur für das geöffnete Turnier, und ein Tab, in dem das Turnier geöffnet ist, übernimmt die gespeicherten Einstellungen.',
              'Rückgängig für destruktive Aktionen: Das Löschen eines Teilnehmers oder einer Runde, Zurückziehen, Mischen oder Umsortieren der Teilnehmer, Neuberechnen der Paarungen, Auslosen der Teams, Löschen aller Daten, Ersetzen des Turniers durch einen Import und Speichern von Einstellungen, die Runden neu erstellen, zeigen 10 Sekunden lang eine Meldung mit dem Button „Rückgängig“ (sie bleibt, solange sie überfahren oder fokussiert ist). Die letzten 20 solcher Änderungen des geöffneten Turniers lassen sich mit dem neuen Rückgängig-Button in der Kopfzeile oder Strg+Z (nicht beim Tippen in einem Feld) zurücknehmen, solange sich seitdem nichts anderes geändert hat: Jede andere Änderung, etwa ein Ergebnis oder eine Umbenennung, oder eine Änderung aus einem anderen Tab beendet den Verlauf, damit keine spätere Änderung verloren geht; der Verlauf liegt nur im Arbeitsspeicher und endet auch beim Öffnen eines anderen Turniers oder Neuladen der Seite, und Zuschauer können nichts rückgängig machen.',
            ],
          },
          {
            title: 'Fehlerbehebungen',
            items: [
              'Die Turnierliste aktualisiert sich sofort, wenn ein nicht geöffnetes Turnier umbenannt oder gelöscht wird: Bisher zeigte sie den alten Namen oder das gelöschte Turnier bis zum Neuladen der Seite weiter an.',
              'Anzeige-Adressen ohne Seite, etwa ?readonly=1&focus=1&rotate=1 an der Startadresse, behalten ihre Parameter bei der Weiterleitung zur Tabelle: Bisher wurden die große Ansicht und der automatische Wechsel nicht eingeschaltet, und das Neuladen eines Read-only-Tabs öffnete das Turnier zum Bearbeiten. Dasselbe gilt für Adressen von Seiten, die nicht verfügbar sind (Einstellungen, Turnierliste, Registrierung und Teilen in einem Read-only-Tab oder für Zuschauende).',
              'Das Anlegen eines Turniers, das Öffnen eines anderen und das Löschen des geöffneten Turniers zeigen ihre Bestätigung in der Turnierliste an; sie erschien bisher nie.',
              'Die Seite zum Teilen des Turniers mit der Adresse und dem QR-Code für Zuschauende lässt sich wieder öffnen: Sie war nur über ihre Adresse erreichbar und steht jetzt in der Navigation der Turnierleitung am lokalen Netzwerkserver. Ein Read-only-Tab öffnet sie nicht mehr.',
              'In der Kopfzeile der Turnierleitung auf dem Host im lokalen Netzwerk schieben schmale Bildschirme keine Schaltflächen mehr aus dem Fenster und verdecken das Logo nicht mehr mit der Suche: Unter 520 px rücken die Schaltflächen zusammen und die Dokumentation wandert ins Menü, der Turniername wird auf den verbleibenden Platz gekürzt, und unter 380 px ist nur das Logo (weiterhin der Link zur Tabelle) zu sehen.',
              'Im hellen Design haben abgeschwächte Texte (Navigation, Hilfe- und Hinweistexte, Datumsangaben, Tabellenköpfe, die Version in der Fußzeile) und der Button zum Löschen aller Daten genug Kontrast.',
              'Das Bestätigen einer Eingabemethode (z. B. Japanisch) mit Enter löst keine Suche, Umbenennung, Wertungsänderung oder das Hinzufügen von Teilnehmenden mehr aus.',
              'Das Importieren einer Datei in den Einstellungen ersetzt das aktuelle Turnier nicht mehr ohne Rückfrage: Ein Dialog bietet an, sie als neues Turnier zu importieren (Standard), das aktuelle zu ersetzen oder abzubrechen, und die Seiten Tabelle und Runden zeigen einen Hinweis mit Link zu den Einstellungen, solange Runde 1 noch automatisch zum geplanten Zeitpunkt starten wird.',
              'Im dunklen Modus sind jetzt auch die Bedienelemente und Scrollbalken des Browsers (Kontrollkästchen, Auswahllisten, Datei-Schaltflächen und Eingabefelder) dunkel, der Spielervergleich zeigt keine weißen Tabellenzellen mehr, und die Druckansicht bleibt hell, sodass ihre Überschriften lesbar sind.',
              'Die Einstellungsdialoge für Runde und Spiel zeigen das Kontrollkästchen für die feste Anzahl von Spielen mit vollständiger Beschriftung und ohne horizontalen Scrollbalken.',
              'Im dunklen Modus sind Symbolschaltflächen beim Überfahren, die Bedienelemente der Suche sowie Hilfe-, Warn- und Fehlertexte in Dialogen, Formularen und Listen (auch der Knopf „Konflikt“ einer Begegnung mit Spielermeldungen) lesbar, im hellen Design ebenso die Knöpfe „Gemeldet“ und „Korrigiert“.',
              'Im dunklen Modus nutzen die sekundären Schaltflächen (etwa „Abbrechen“), die Optionen für kampflose Wertung, Drucken und Satzsieger sowie die Fußzeile die Farben des Themes und wirken nicht mehr hell und deaktiviert.',
              'Der Sprung zu einem Suchergebnis hebt es wieder mit einem Puls hervor, und das Symbol der aktiven Ansichtsrotation dreht sich wieder.',
              'Gruppentabellen bleiben in ihrer Karte: Sie überlappen sich nicht mehr, ragen nicht mehr heraus, und ihre Überschriften haben etwas Abstand zum Rand.',
              'Dialoge zeigen keinen Scrollbalken mehr, obwohl der Inhalt passt, und die Erklärung in den Spieleinstellungen sowie die Mitgliederbearbeitung eines Teams halten Abstand zum Rand.',
              'Die Datei-Schaltfläche für den CSV-Import sieht wie die anderen Schaltflächen der App aus.',
              'Es wird kein Scrollbalken angezeigt, wenn der Seiteninhalt ins Fenster passt.',
              'Wird eine Datei wie das Web-App-Manifest direkt in einem Browser-Tab geöffnet, ersetzt sie nicht mehr die Offline-Startseite der installierten App: Nur HTML-Seiten der App werden als Offline-Grundgerüst gespeichert.',
              'Eine Swiss-Auslosung in einer späten Runde eines großen Teilnehmerfelds kann die App nicht mehr einfrieren, wenn es keine Paarung ohne Wiederholung gibt: Die Suche ist jetzt begrenzt und weicht auf die Paarung mit den wenigsten Wiederholungen aus.',
              'Das Löschen einer Runde sowie das Ändern von Sportart oder Wertungsregeln werden jetzt auch von der App selbst abgelehnt und nicht nur in der Oberfläche ausgeblendet: Eine Runde mit eingetragenen Ergebnissen (Sätze, Punkte oder Ausgang) sowie die Runden von Turnierbaum oder Gruppen lassen sich nicht mehr löschen, und Sportart und Wertungsregeln sind mit Erklärung gesperrt, sobald Runden existieren, die sich weder neu aufbauen noch löschen lassen; solange Turnierbaum oder Gruppen noch ohne Ergebnis sind, baut eine Änderung sie mit den Formaten der neuen Sportart neu auf.',
              'Ungespeicherte Änderungen in den Einstellungen gehen nicht mehr verloren, wenn sich die gespeicherten Einstellungen zwischenzeitlich ändern (zum Beispiel in einem anderen Tab, nach einem Import oder wenn der geplante Start erreicht ist): Deine Änderungen bleiben erhalten, unberührte Felder übernehmen die neuen Werte und ein Hinweis erklärt, dass deine Änderungen beim Speichern übernommen werden.',
              'Beschädigte oder von Hand bearbeitete Turnierdateien werden beim Importieren und Laden jetzt geprüft: unbekannte Rundentitel, unsinnige Zahlen (zum Beispiel tausende Spielfelder), doppelte Teilnehmenden- oder Phasen-IDs sowie fehlerhafte Tabellen, Platzierungen oder Turnierbaum-Verknüpfungen werden abgelehnt oder korrigiert, statt die App einzufrieren, und ein unerwarteter Fehler auf einer Seite zeigt statt einer leeren Seite eine Wiederherstellungsansicht mit JSON-Export, Turnierliste und Neuladen. Das Importieren einer gültigen Datei in der Turnierliste, die nicht gespeichert werden kann, meldet das jetzt (voller Browser-Speicher), statt eine defekte Datei anzuzeigen, und exportierte Dateien aller Phasenarten sind durch Import-Rundlauf-Tests abgedeckt.',
              'Ein fehlgeschlagenes Speichern (zum Beispiel bei vollem, gesperrtem oder nicht verfügbarem Browser-Speicher) bleibt nicht mehr unbemerkt: Ein dauerhafter Hinweis erklärt, dass Änderungen nicht gespeichert werden, bietet den Export des Turniers an, verweist auf die Turnierliste zum Löschen alter Turniere, fragt nach, bevor du ein anderes Turnier öffnest oder anlegst und dabei ungespeicherte Änderungen verlierst, und verschwindet nach dem nächsten erfolgreichen Speichern.',
              'Das Ändern der Setzliste sowie das Hinzufügen, Löschen oder Zurückziehen von Teilnehmenden nach dem Erzeugen von Turnierbaum oder Gruppen erzeugt diese neu, solange kein Ergebnis eingetragen ist; danach (oder nach Start der ersten Runde) sind Setzliste und Hinzufügen mit Erklärung gesperrt, statt ohne Wirkung zu bleiben.',
              'Die Eingabe von Ergebnissen bleibt auch in großen Turnieren flüssig: Ergebnisse werden nach einer kurzen Tipppause gespeichert und veröffentlicht (beim Verlassen der Seite sofort), und die Rangfolge wird nicht mehr bei jedem Tastendruck für jede Runde neu berechnet.',
              'Ein Ergebnis, das kurz vor dem Neuladen oder Schließen der Seite eingetippt wurde, geht nicht mehr verloren.',
              'Nur der Computer, auf dem der Host im lokalen Netzwerk läuft, kann das Turnier steuern; andere Geräte im Netzwerk können sich nicht mehr als Turnierleitung ausgeben.',
              'Der Host im lokalen Netzwerk beendet sich nicht mehr, wenn er eine fehlerhafte Anfrage erhält.',
              'Der Host im lokalen Netzwerk begrenzt Live-Verbindungen, trennt hängende Zuschauergeräte und sendet Sicherheits-Header.',
              'Die Swiss-Paarung berücksichtigt Ergebnisse gegen später zurückgezogene Teilnehmende, passend zur Tabelle.',
              'Teilnehmende, die schon in einer Runde eingeplant sind, können nicht mehr gelöscht werden (das änderte unbemerkt Ergebnisse und Rangfolge ihrer Gegner); Zurückziehen bleibt möglich.',
              'Die Zeiten der Read-only-Anzeige entsprechen der Dokumentation: Die Rundenseite scrollt nach 10 Sekunden ohne Bedienung zur laufenden Begegnung (bisher nach 5 Sekunden), und im Vollbild verschwindet der Mauszeiger nach 5 Sekunden (bisher nach 3 Sekunden).',
              'Bei einer K.-o.-, Doppel-K.-o.-, Platzierungs- oder Gruppenphase listet die Tabelle jetzt unter der Phasenwertung auch die Teilnehmenden mit allen Steuerungen (Setzliste, Umbenennen, Löschen, Zurückziehen, Teammitglieder), sodass sich Teilnehmende vor und nach dem Erzeugen des Turnierbaums verwalten lassen.',
              'In den Phaseneinstellungen sind die Kontrollkästchen für ein eigenes Format von Finale, Halbfinale, Viertelfinale oder den letzten Runden eines Turnierbaums wieder sichtbar und anklickbar (sie waren auf null Breite gestaucht), und bei „Rückspiel im Großen Finale austragen“ steht das Kontrollkästchen neben seiner Beschriftung mit der Erklärung darunter.',
              'Der Tabellen-Tab einer späteren Phase, die noch nicht begonnen hat, sagt nur das, statt einer leeren Teilnehmertabelle mit „0 registriert“.',
              'Ein leerer Name beim Umbenennen im Bearbeitungsmodus der Tabelle behält den alten Namen, statt eine Zeile ohne Namen zu hinterlassen, und Leerzeichen um einen neuen Namen werden entfernt.',
              'Die Sortierung der Tabelle nach Position funktioniert in beide Richtungen, und die Positionsspalte wird in der offiziellen Reihenfolge als aufsteigend sortiert angesagt (vorher absteigend).',
              'Bevor die erste Runde startet, sind die Spaltenköpfe der Tabelle reiner Text: Die Tabelle ist dann die Setzliste, und die Köpfe sehen nicht mehr sortierbar aus und werden nicht mehr als sortiert angesagt.',
              'Bei „Teams einmal auslosen“ behandeln Tabelle, Hinzufügen-Dialog und Mitglieder-Schaltfläche die Einträge bis zur Auslosung als Personen („Alle Spieler“, „Spieler hinzufügen“) und danach als Teams; Mitglieder in importiertem CSV-Text werden vor der Auslosung ignoriert, und die Vorschau des Imports nennt den Grund.',
              'Die Rangliste, die Gruppentabellen und der Spielervergleich zeigen Kommazahlen in der Schreibweise der Sprache, zum Beispiel die Tabellenpunkte eines Unentschiedens als „0,5“ und halbe Punkte als „10,5“ statt mit Dezimalpunkt, und eine Differenz, die auf null rundet, als „0“ statt „-0“.',
              'Die Namen in den Platzierungen eines Turnierbaums und in den Gruppentabellen erscheinen als normaler Text statt im kleinen grauen Stil der Spaltenköpfe.',
              'Auf schmalen Bildschirmen steht das Freilos einer Runde unter dem Rundentitel, und ein langer Name macht die Seite nicht mehr breiter als den Bildschirm.',
              'Die Aufgeben-Schaltfläche jeder Tabellenzeile nennt für Screenreader die Person (zum Beispiel „Teilnahme aufgeben: Anna“), wie die Löschen-Schaltfläche.',
              'Schaltflächen mit sichtbarem Text werden Screenreadern nicht mehr doppelt vorgelesen (zum Beispiel „Fertig Fertig“), während ihr Tooltip bei Hover oder Tastaturfokus erscheint.',
              'Die Frage vor dem Start nennt eine einzelne nicht eingecheckte Person grammatisch richtig („1 Person ist nicht eingecheckt“).',
              'Die Setzliste lässt sich per Tastatur und auf Touch-Geräten umsortieren, und das Lösch-Symbol in der Tabelle hat ausreichend Kontrast.',
              'Bei zwei Platzierungsphasen gehören die Felder für Setzung und Rundenformat in den Einstellungen zur eigenen Phase: Ihre IDs waren in beiden Phasen gleich, sodass Beschriftungen und Screenreader auf die Felder der ersten verwiesen.',
              'Im Platzierungsturnier heißen Seiten, die auf ein früheres Spiel warten, wie dokumentiert „Sieger von M3“ oder „Verlierer von M3“, ohne die Plätze dieses Spiels („Sieger von M3 · 1–4“).',
              'Screenreader nennen die Rundenlisten eines Doppel-K.-o.-Turnierbaums mit ihrem Baum („Gewinnerbaum Runde 1“, „Verliererbaum Finale“) statt zweimal „Runde 1“.',
              'Zwei unbenannte Phasen desselben Modus werden in den Phasen-Tabs, beim Button „Nächste Phase starten“, im Ergebnisexport und in der Druckansicht an ihrer Nummer unterschieden („Schweizer System (Phase 2)“).',
              'Runden eines Platzierungsturniers heißen „Platzierungsrunde 1“ statt doppelt „Runde 1 – Runde 1“.',
              'Screenreader nennen eine Runde ohne Titel „Runde 1“ statt „Runde 1 –“.',
              'Die Torfelder einer Fußball-Begegnung heißen für Screenreader „Tore: Anna“ statt „Tore 1: Anna“.',
              'Mit nur einer Phase verweist die Tabellenseite nicht mehr auf Phasen-Tabs, die es nicht gibt (eine ungültige Referenz für Screenreader).',
              'Das erste Berechnen der Paarungen einer Runde meldet neben der Rückgängig-Schaltfläche „Paarungen von Runde 1 berechnet“ statt „neu berechnet“.',
              'Beim Schließen der Einstellungen (auch die eines nicht geöffneten Turniers) mit Escape oder einer Schaltfläche kehrt der Tastaturfokus zu dem Element zurück, das sie geöffnet hat, statt auf die Seite zu fallen.',
              'Beim Drucken jeder Seite erscheinen Kopfzeile, Navigation, Fußzeile und Sprunglink der App nicht mehr, und die gedruckte Dokumentation hat die Seitenliste nicht mehr neben dem Text; vorher ließen nur die Tabellen- und Rundenseite sie weg.',
              'Eine unbekannte Adresse der App zeigt die Tabelle statt einer leeren Seite.',
              'Ein langer Turniername macht die Kopfzeile der Turnierleitung am lokalen Netzwerkserver nicht mehr breiter als den Handybildschirm: Der Name wird mit Auslassungspunkten gekürzt.',
              'Die Dateinamen von Exporten schreiben Umlaute aus („Frühjahrs-Cup“ wird zu fruehjahrs-cup.json), statt sie wegzulassen (fr-hjahrs-cup.json).',
              'Der Button zum Löschen aller Daten heißt „Alles löschen“ wie seine Rückfrage, statt „Lösche alles“.',
            ],
          },
        ],
      },
      {
        title: 'v4.0.0',
        subsections: [
          {
            title: 'Funktionen',
            items: [
              'Mehrere Turnierphasen mit Übergängen der Teilnehmenden konfigurieren.',
              'K.-o.-Modus (einfach) mit Freilosen, optionalem Spiel um Platz 3, Format pro Runde und Platzierungen ergänzt.',
              'Doppel-K.-o.-Modus ergänzt: Verlierer wechseln in den Verliererbaum, nach zwei Niederlagen scheidet man aus, und ein optionales Rückspiel im Großen Finale wird nur bei Bedarf gespielt.',
              'Gruppenphase (Jeder gegen jeden) mit mehreren Gruppen, ein oder zwei Begegnungen, einer Tabelle pro Gruppe und Weiterkommen der besten N jeder Gruppe in die nächste Phase ergänzt.',
              'Platzierungsturnier ergänzt: Jedes Spiel entscheidet über einen Platzbereich (1–8 / 9–16, dann 1–4, 5–8 …), bis jede Person einen genauen Platz hat; bei ungeraden Gruppen mit Freilos.',
              'Schweizer-Variante pro Phase wählbar: beschleunigte (Baker) oder dänische Paarung.',
              'Teams aus mehreren Personen: Mitglieder fester Teams eintragen, Teams einmal auslosen oder jede Runde neue Partner auslosen (Schweizer System, Rangliste pro Person).',
              'Sportart wählen (Volleyball, Badminton, Fußball, eSports, Snooker, Darts), die Wertungsregeln und Begriffe festlegt (Sätze, Tore, Maps, Frames, Legs).',
              'Unentschieden zulassen: Fußball-Ergebnisse, eine feste Anzahl Spiele pro Begegnung und Punkte für Sieg und Unentschieden in der Tabelle (mit Spalten für Unentschieden und Tabellenpunkte).',
              'Begegnungen ohne Sätze als Sieg, Unentschieden oder Niederlage erfassen.',
              'Mehrere unabhängige Turniere in einem Browser verwalten: anlegen, wechseln, umbenennen, exportieren, importieren und löschen über eine neue Turnierliste.',
              'Tie-Breaker der Rangliste pro Turnier und pro Phase einstellbar; neu: Buchholz, Median-Buchholz und Gegnerleistung.',
              'Das Spielformat pro Runde und pro Begegnung festlegen.',
              'Präsentationsansicht: Die aktuelle Runde steht zuerst (beendete Runden darunter) und wird bei jedem Ansichtswechsel wieder angezeigt.',
              'Turniere werden in einem versionierten Format (v2) gespeichert; bestehende Daten werden automatisch migriert.',
              'Footer-Version mit der Versionshistorie verknüpft.',
            ],
          },
          {
            title: 'Fehlerbehebungen',
            items: [
              'Live-Zuschauer im lokalen Netzwerk erhalten Turnier-Updates wieder, wenn die App installiert oder gecacht ist (der Service Worker fängt die Live-API nicht mehr ab).',
              'Präsentationsansicht: Einzelne Satzergebnisse sind so groß wie die Namen, Spielernamen nutzen die freie Tabellenbreite und helle Tabellenköpfe im Dunkelmodus korrigiert.',
              'Aktionsschaltflächen der Tabellen- und Rundenansicht in Druckansichten ausgeblendet.',
              'Tabelle und Spielhistorie zählen nur noch die Spiele bis einschließlich zum entscheidenden, wenn die Gewinnspiele einer Runde nach der Ergebniseingabe gesenkt werden.',
              'Dänische Schweizer Phasen bieten „Bye neu berechnen“ nicht mehr an: Das dänische Freilos ist durch seine Regel festgelegt, und das Neuberechnen des Freiloses in beschleunigten Phasen nutzt jetzt dieselbe Rangfolge wie die Paarung.',
            ],
          },
        ],
      },
      {
        title: 'v3.0.0',
        subsections: [
          {
            title: 'Funktionen',
            items: [
              'Rundenfortschritt und Freilosbehandlung verbessert.',
              'Druckansicht ergänzt.',
              'Spielervergleichs-Overlay ergänzt.',
              'Dokumentationsüberschriften bleiben beim Scrollen sichtbar.',
              'Veröffentlichte Version im Footer angezeigt.',
              'Redux-gesteuerte Darstellung reduziert und den React Compiler aktiviert.',
              'Turnierstatus in Redux verschoben.',
              'Styles in CSS-Module aufgeteilt und Tailwind entfernt.',
            ],
          },
          {
            title: 'Fehlerbehebungen',
            items: [
              'Satzwerte im Fokusmodus an verfügbare Containerbreite und Satzanzahl angepasst.',
              'Paarungsprobleme in Runde eins und unteren Gruppen korrigiert.',
              'Freilosauswahl und erneutes Auslosen nach einem Freilos-Tausch korrigiert.',
              'Freilose als bestmögliche Siege gewertet.',
              'Spielerpositionen vor Abschluss einer Begegnung korrigiert.',
              'Rundenlayout stabilisiert.',
              'Barrierefreiheit beim Drag-and-drop verbessert.',
              'Nicht ablegbare Bedienelemente beim Tastatur-Drag-and-drop übersprungen.',
              'Layout-Links beim Tastatur-Drag-and-drop aus der Tab-Reihenfolge entfernt.',
              'Fokusverhalten des oberen Menüs wiederhergestellt.',
              'Kontrast des Dialogs im dunklen Modus verbessert.',
              'Freilose im Spieler-Overlay anklickbar gemacht.',
              'Leerlauf-Scrolling im Fokusmodus korrigiert.',
              'Turniermenüs fixiert.',
              'Containernamen sowie lokale Start- und Build-Skripte aktualisiert.',
            ],
          },
        ],
      },
      {
        title: 'v2.1.2',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Zeitbehandlung zwischen Runden korrigiert.'],
          },
        ],
      },
      {
        title: 'v2.1.1',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Startzeitbehandlung und Runden-UX verbessert.'],
          },
        ],
      },
      {
        title: 'v2.1.0',
        subsections: [
          {
            title: 'Funktionen',
            items: ['Turnieransichten und Rundenverwaltung erweitert.'],
          },
        ],
      },
      {
        title: 'v2.0.4',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Abhängigkeitsautomatisierung und Formatierungskonfiguration aktualisiert.'],
          },
        ],
      },
      {
        title: 'v2.0.3',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Maximale Einstellung für Gewinnsätze auf 99 erhöht.'],
          },
        ],
      },
      {
        title: 'v2.0.2',
        subsections: [
          {
            title: 'Funktionen',
            items: [
              'Begegnungserfassung, Read-only-Links, Service-Worker-Cache und Layouts verbessert.',
            ],
          },
        ],
      },
      {
        title: 'v2.0.1',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Semantik interaktiver Bedienelemente verbessert.'],
          },
        ],
      },
      {
        title: 'v2.0.0',
        subsections: [
          {
            title: 'Funktionen',
            items: [
              'Responsive Oberfläche, Barrierefreiheit, Teilen, zweisprachige Dokumentation, Suche und Speicherarchitektur erweitert.',
            ],
          },
        ],
      },
      {
        title: 'v1.2.2',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Erneutes Auslosen bestehender Ergebnisse verbessert.'],
          },
        ],
      },
      {
        title: 'v1.2.1',
        subsections: [
          {
            title: 'Funktionen',
            items: ['Begegnungen über aktive Runden hinweg ermöglicht.'],
          },
        ],
      },
      {
        title: 'v1.2.0',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['404-Behandlung, Freiloslogik und Warnungen im Release-Workflow korrigiert.'],
          },
        ],
      },
      {
        title: 'v1.1.1',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Wartungsrelease.'],
          },
        ],
      },
      {
        title: 'v1.1.0',
        subsections: [
          {
            title: 'Funktionen',
            items: ['PWA-Installation und Offline-Unterstützung ergänzt.'],
          },
        ],
      },
      {
        title: 'v1.0.2',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Build-Konfiguration korrigiert.'],
          },
        ],
      },
      {
        title: 'v1.0.1',
        subsections: [
          {
            title: 'Fehlerbehebungen',
            items: ['Wartungsrelease.'],
          },
        ],
      },
      {
        title: 'v1.0.0',
        subsections: [
          {
            title: 'Funktionen',
            items: ['Erste Veröffentlichung.'],
          },
        ],
      },
    ],
  },
]

const featureDocs = [
  sportsDocs,
  tieBreakersDocs,
  swissDocs,
  groupsDocs,
  eliminationDocs,
  doubleEliminationDocs,
  placementDocs,
  teamsDocs,
  libraryDocs,
  selfReportDocs,
]

// Feature pages are inserted before the limitations page.
const withFeatureDocs = (pages: DocPage[], language: 'en' | 'de') => {
  const extra = featureDocs.flatMap((docs) => docs[language])
  const index = pages.findIndex((page) => page.slug === 'limitations')
  return index < 0
    ? [...pages, ...extra]
    : [...pages.slice(0, index), ...extra, ...pages.slice(index)]
}

const docsByLanguage = { en: withFeatureDocs(en, 'en'), de: withFeatureDocs(de, 'de') }

export const getDocs = (language: typeof locale) => docsByLanguage[language]
