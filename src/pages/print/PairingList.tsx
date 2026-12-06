import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import { formatStartTime } from '../rounds/formatStartTime'
import { describeMatchFormat, type FormatTerms } from './printText'
import type { PrintMatch, PrintRound } from './printSheetData'

type Props = {
  printRound: PrintRound
  heading: string
  subheading: string
  gameTerms: FormatTerms
}

type Column = {
  key: string
  header: string
  getText: (match: PrintMatch) => string
}

const getMatchBadge = (match: PrintMatch) => {
  const parts = [match.label, match.group ? tf('phasesGroupBadge', { group: match.group }) : '']
  return parts.filter(Boolean).join(' · ')
}

/** The optional columns; one that is empty for every match is left out. */
const getOptionalColumns = (matches: PrintMatch[], gameTerms: FormatTerms) => {
  const columns: Column[] = [
    {
      key: 'time',
      header: t('printTime'),
      getText: (match) => (match.startTime ? formatStartTime(match.startTime) : ''),
    },
    { key: 'court', header: t('court'), getText: (match) => String(match.court ?? '') },
    { key: 'match', header: t('printMatch'), getText: getMatchBadge },
    {
      key: 'format',
      header: t('printFormat'),
      getText: (match) => describeMatchFormat(match, gameTerms),
    },
  ]
  return columns.filter((column) => matches.some((match) => column.getText(match) !== ''))
}

/** The pairing list of one round: time, court, both sides and format per match, large for the wall. */
export function PairingList({ printRound, heading, subheading, gameTerms }: Props) {
  const { matches, byeName, restNames } = printRound
  const columns = getOptionalColumns(matches, gameTerms)
  const leading = columns.filter((column) => column.key !== 'format')
  const trailing = columns.filter((column) => column.key === 'format')
  const sideClass = classNames(sharedStyles, styles, 'pairings-side')
  const hiddenClass = classNames(sharedStyles, styles, 'sr-only')
  return (
    <section
      aria-labelledby="print-pairings-title"
      className={classNames(sharedStyles, styles, 'pairings')}
    >
      <header className={classNames(sharedStyles, styles, 'pairings-head')}>
        <h1 id="print-pairings-title">{heading}</h1>
        {subheading && <p>{subheading}</p>}
      </header>
      <table className={classNames(sharedStyles, styles, 'pairings-table')}>
        <caption className={hiddenClass}>{heading}</caption>
        <thead>
          <tr>
            {leading.map((column) => (
              <th key={column.key} scope="col">
                {column.header}
              </th>
            ))}
            <th scope="col">{t('printSideA')}</th>
            <th scope="col">
              <span className={hiddenClass}>{t('versus')}</span>
            </th>
            <th scope="col">{t('printSideB')}</th>
            {trailing.map((column) => (
              <th key={column.key} scope="col">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => (
            <tr key={match.id}>
              {leading.map((column) => (
                <td key={column.key}>{column.getText(match)}</td>
              ))}
              <td className={sideClass}>{match.sideA}</td>
              <td aria-hidden="true">{t('versus')}</td>
              <td className={sideClass}>{match.sideB}</td>
              {trailing.map((column) => (
                <td key={column.key}>{column.getText(match)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {byeName && (
        <p className={classNames(sharedStyles, styles, 'pairings-note')}>
          {t('bye')}: {byeName}
        </p>
      )}
      {restNames.length > 0 && (
        <p className={classNames(sharedStyles, styles, 'pairings-note')}>
          {t('teamsResting')}: {restNames.join(', ')}
        </p>
      )}
    </section>
  )
}
