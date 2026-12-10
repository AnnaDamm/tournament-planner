import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ElementHandle, Page } from 'puppeteer'
import { describe, expect, it } from 'vitest'
import { captureDownload } from './support/downloads'
import { openSection } from './support/navigation'
import { openOrganiser } from './support/pages'
import {
  enterRating,
  expectParticipantNames,
  openAddDialog,
  startEditing,
  stopEditing,
  waitForDialogClosed,
} from './support/participants'
import {
  byName,
  clickButton,
  expectNoText,
  expectText,
  fillLabelled,
  getPageText,
} from './support/queries'
import { useE2eSession } from './support/session'
import { getTableColumn } from './support/tables'
import {
  addParticipants,
  createRound,
  fillScores,
  getMatches,
  startRound,
} from './support/tournament'

const session = useE2eSession()

const byteOrderMark = String.fromCodePoint(0xfeff)

const exportTable = (page: Page) =>
  captureDownload(page, () => clickButton(page, 'CSV exportieren'))

/** The lines of a downloaded CSV without the byte order mark. */
const toLines = (text: string) => text.replace(byteOrderMark, '').split(/\r?\n/).filter(Boolean)

/** The CSV lines split into cells at the semicolons (for cells without quotes). */
const toCells = (text: string) => toLines(text).map((line) => line.split(';'))

/** Writes `content` to a new temporary file and chooses it in the dialog's file field. */
const chooseCsvFile = async (page: Page, fileName: string, content: string | Buffer) => {
  const directory = await mkdtemp(join(tmpdir(), 'tourny-e2e-csv-'))
  const path = join(directory, fileName)
  await writeFile(path, content)
  // Puppeteer's ARIA query does not find file inputs, so the field is found through its label.
  const control = await page.waitForFunction(
    (labelText: string) => {
      const labels = [...document.querySelectorAll('label')]
      const label = labels.find((item) => item.textContent?.trim() === labelText)
      return label?.control ?? null
    },
    {},
    'CSV-Datei importieren',
  )
  const input = control.asElement() as ElementHandle<HTMLInputElement> | null
  if (!input) {
    throw new Error('No file field "CSV-Datei importieren"')
  }
  await input.uploadFile(path)
}

const isCsvChecked = (page: Page) =>
  page.$eval(byName('Text als CSV lesen'), (box) => (box as HTMLInputElement).checked)

const emptyTableHeader = ['POS.', 'Spieler', 'SIEGE', 'SPIELE', 'SÄTZE', 'PUNKTE']

describe('CSV export of the table', () => {
  it('downloads the ranking as shown, as semicolon CSV with a byte order mark', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])
    await createRound(page)
    await startRound(page)
    const [first, second] = await getMatches(page)
    if (!first || !second) {
      throw new Error('Round 1 has fewer than two matches')
    }
    await fillScores(page, { ...first, sets: [[11, 3]] })
    await fillScores(page, { ...second, sets: [[11, 9]] })
    await openSection(page, 'Tabelle')
    await clickButton(page, 'Spieler')
    await expectParticipantNames(page, ['Anna', 'Bernd', 'Clara', 'Dieter'])

    const { fileName, text } = await exportTable(page)

    expect(fileName).toMatch(/-table\.csv$/)
    expect(text.startsWith(byteOrderMark)).toBe(true)
    const [header, ...rows] = toCells(text)
    expect(header).toEqual(emptyTableHeader)
    expect(rows.map((row) => row[1])).toEqual(['Anna', 'Bernd', 'Clara', 'Dieter'])
    const shownPositions = await getTableColumn(page, 'Pos.')
    expect(rows.map((row) => row[0])).toEqual(shownPositions)
    const winner = rows.find((row) => row[1] === first.first)
    expect(winner?.slice(2)).toEqual(['1', '1', '1:0 (+1)', '11:3 (+8)'])
  })

  it('exports ratings as numbers with a decimal comma and neutralises formulas', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['=1+1', '@Bernd', 'Clara; Vereinsmeisterin'])
    await startEditing(page)
    await enterRating(page, '=1+1', '1850,5')
    await stopEditing(page)

    const { text } = await exportTable(page)

    const lines = toLines(text)
    expect(lines[0]).toBe('POS.;Spieler;Rating;SIEGE;SPIELE;SÄTZE;PUNKTE')
    expect(lines[1]).toBe("1;'=1+1;1850,5;0;0;0:0 (0);0:0 (0)")
    expect(lines[2]).toBe("2;'@Bernd;;0;0;0:0 (0);0:0 (0)")
    expect(lines[3]).toBe('3;"Clara; Vereinsmeisterin";;0;0;0:0 (0);0:0 (0)')
  })

  it('exports only the header for an empty table', async () => {
    const page = await openOrganiser(session.context, session.host)

    const { text } = await exportTable(page)

    expect(toCells(text)).toEqual([emptyTableHeader])
  })
})

describe('CSV import in the add dialog', () => {
  it('reads a file, previews it with its warnings and adds the participants', async () => {
    const page = await openOrganiser(session.context, session.host)
    await addParticipants(page, ['Dieter'])
    await openAddDialog(page)

    const csv = 'Name;Verein;Rating\nAnna;TSV;1500\nBernd;;\n;SC;\nanna;FC;stark\ndieter;;\n'
    await chooseCsvFile(page, 'teilnehmer.csv', csv)

    await expectText(page, '4 Einträge werden hinzugefügt.')
    expect(await isCsvChecked(page)).toBe(true)
    const dialogText = await getPageText(page)
    expect(dialogText).toContain('Davon 1 mit Rating.')
    expect(dialogText).toContain('Kopfzeile erkannt: Name, Verein, Rating.')
    expect(dialogText).toContain('1 Zeile ohne Namen wird übersprungen.')
    expect(dialogText).toContain(
      'Namen, die im Text mehrfach vorkommen (werden trotzdem hinzugefügt): anna.',
    )
    expect(dialogText).toContain(
      'Namen, die im Turnier bereits vorhanden sind (werden trotzdem hinzugefügt): dieter.',
    )
    expect(dialogText).toContain(
      'Zellen der Rating-Spalte ohne gültige Zahl werden ohne Rating importiert: 1.',
    )
    expect(dialogText).toContain('Ignorierte Spalten (werden nicht gespeichert): Verein.')

    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)
    await expectParticipantNames(page, ['Dieter', 'Anna', 'Bernd', 'anna', 'dieter'])
    expect(await getTableColumn(page, 'Rating')).toEqual(['', '1500', '', '', ''])
  })

  it('reads a Windows-1252 file', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openAddDialog(page)

    await chooseCsvFile(page, 'alt.csv', Buffer.from('Jürgen\r\nRené\r\n', 'latin1'))

    await expectText(page, '2 Einträge werden hinzugefügt.')
    await expectNoText(page, 'übersprungen')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)
    await expectParticipantNames(page, ['Jürgen', 'René'])
  })

  it('reads pasted text as CSV only when asked to', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openAddDialog(page)

    await fillLabelled(page, 'Spielernamen', 'Name,Mitglieder\nTeam Nord,Anna|Bernd')
    await expectNoText(page, 'werden hinzugefügt')
    await page.locator(byName('Text als CSV lesen')).click()

    await expectText(page, '1 Eintrag wird hinzugefügt.')
    await expectText(page, 'Mitglieder werden ignoriert, weil dieses Turnier Einzelspieler hat.')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)
    await expectParticipantNames(page, ['Team Nord'])
  })

  it('reads the first column as the name when no line names the columns', async () => {
    const page = await openOrganiser(session.context, session.host)
    await openAddDialog(page)

    await chooseCsvFile(page, 'ohne-kopfzeile.csv', 'Anna;TSV\nBernd;SC\n')

    await expectText(page, '2 Einträge werden hinzugefügt.')
    await expectText(page, 'Ignorierte Spalten (werden nicht gespeichert): 2.')
    await expectNoText(page, 'Kopfzeile erkannt')
    await clickButton(page, 'Hinzufügen')
    await waitForDialogClosed(page)
    await expectParticipantNames(page, ['Anna', 'Bernd'])
  })
})
