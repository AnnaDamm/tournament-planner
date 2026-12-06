import styles from './PrintPage.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { t, tf } from '../../i18n'
import { formatStartTime } from '../rounds/formatStartTime'
import { describeMatchFormat } from './printText'
import type { PrintMatch, PrintRound } from './printSheetData'

type Props = {
  printRound: PrintRound
  heading: string
  subheading: string
  gamesTerm: string
}

const getMatchBadge = (match: PrintMatch) => {
  const parts = [match.label, match.group ? tf('phasesGroupBadge', { group: match.group }) : '']
  return parts.filter(Boolean).join(' · ')
}

/** The pairing list of one round: time, court, both sides and format per match, large for the wall. */
export function PairingList({ printRound, heading, subheading, gamesTerm }: Props) {
  const { matches, byeName, restNames } = printRound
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
        <caption className={classNames(sharedStyles, styles, 'sr-only')}>{heading}</caption>
        <thead>
          <tr>
            <th scope="col">{t('printTime')}</th>
            <th scope="col">{t('court')}</th>
            <th scope="col">{t('printMatch')}</th>
            <th scope="col">{t('printSideA')}</th>
            <th scope="col">
              <span className={classNames(sharedStyles, styles, 'sr-only')}>{t('versus')}</span>
            </th>
            <th scope="col">{t('printSideB')}</th>
            <th scope="col">{t('printFormat')}</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => (
            <tr key={match.id}>
              <td>{match.startTime ? formatStartTime(match.startTime) : ''}</td>
              <td>{match.court ?? ''}</td>
              <td>{getMatchBadge(match)}</td>
              <td className={classNames(sharedStyles, styles, 'pairings-side')}>{match.sideA}</td>
              <td aria-hidden="true">{t('versus')}</td>
              <td className={classNames(sharedStyles, styles, 'pairings-side')}>{match.sideB}</td>
              <td>{describeMatchFormat(match, { games: gamesTerm })}</td>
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
