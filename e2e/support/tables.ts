import type { Page } from 'puppeteer'

/** One body row of a table: visible cell text by the text of its column header. */
export type TableRow = Record<string, string>

type RawTable = { headers: string[]; rows: string[][] }

const readRawTable = (page: Page, tableSelector: string): Promise<RawTable> =>
  page.$eval(tableSelector, (table) => {
    const headerCells = [...table.querySelectorAll('thead th')]
    const bodyRows = [...table.querySelectorAll('tbody tr')]
    return {
      headers: headerCells.map((cell) => (cell.textContent ?? '').trim()),
      rows: bodyRows.map((row) =>
        [...row.querySelectorAll('td, th')].map((cell) => (cell as HTMLElement).innerText.trim()),
      ),
    }
  })

// Headers are compared without case: some are shown in capitals by CSS only.
const normalise = (header: string) => header.toLocaleLowerCase('de')

const toRowObject = (headers: string[], cells: string[]): TableRow =>
  Object.fromEntries(headers.map((header, index) => [normalise(header), cells[index] ?? '']))

/**
 * Reads the first table on the page (or the one matched by `tableSelector`) as row objects keyed
 * by the lower-case text of the column headers, for example `row['siege']` on the standings.
 * Columns are found by their header, so the helper does not break when columns move.
 */
export const readTable = async (page: Page, tableSelector = 'table'): Promise<TableRow[]> => {
  const { headers, rows } = await readRawTable(page, tableSelector)
  return rows.map((cells) => toRowObject(headers, cells))
}

/**
 * The visible cell texts of one column, top to bottom, found by its header text (any case).
 * Fails with the known headers when there is no such column.
 */
export const getTableColumn = async (
  page: Page,
  header: string,
  tableSelector = 'table',
): Promise<string[]> => {
  const { headers, rows } = await readRawTable(page, tableSelector)
  const index = headers.map(normalise).indexOf(normalise(header))
  if (index < 0) {
    throw new Error(`No column "${header}" among: ${headers.join(', ')}`)
  }
  return rows.map((cells) => cells[index] ?? '')
}
