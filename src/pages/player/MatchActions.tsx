import styles from './PlayerMatches.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { useLayoutEffect, useRef, useState } from 'react'
import { t } from '../../i18n'
import type { Pairing, PlayerAction } from '../../domain/selfReport/machineTypes'
import type { ReportEntry } from '../../domain/types'
import type { PlayerMatch, PlayerScoring } from '../../live/playerView'
import type { ActionButton } from './actionButtons'
import { opponentName } from './matchTexts'
import { toDraft, type Draft } from './resultDraft'
import { ResultForm } from './ResultForm'
import { ReviewStep } from './ReviewStep'

type Step =
  | { name: 'idle' }
  | { name: 'edit'; draft: Draft }
  | { name: 'review'; action: PlayerAction; entry: ReportEntry; draft?: Draft }

type Props = {
  match: PlayerMatch
  pairing: Pairing
  scoring: PlayerScoring
  buttons: ActionButton[]
  onSend: (action: PlayerAction, entry: ReportEntry) => void
  /** Called when the focus would be lost with a control that disappears. */
  onLeave: () => void
}

/** The buttons of a match and the steps they open: entering and checking. */
export function MatchActions({ match, pairing, scoring, buttons, onSend, onLeave }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState<Step>({ name: 'idle' })
  const leaveRef = useRef(onLeave)

  useLayoutEffect(() => {
    leaveRef.current = onLeave
  })
  useLayoutEffect(() => {
    const container = containerRef.current
    return () => {
      // News from the tournament replaces these actions while they may have the focus.
      if (container?.contains(document.activeElement)) {
        leaveRef.current()
      }
    }
  }, [])

  const { side } = match
  const close = () => {
    setStep({ name: 'idle' })
    onLeave()
  }
  const open = (button: ActionButton) => {
    if (button.step === 'edit') {
      setStep({ name: 'edit', draft: toDraft(button.entry, side) })
      return
    }
    setStep({ name: 'review', action: button.action, entry: button.entry })
  }

  let content = (
    <div className={classNames(styles, 'phone-buttons')}>
      {buttons.map((button, index) => (
        <button
          key={button.label}
          type="button"
          className={classNames(sharedStyles, `button ${index === 0 ? 'primary' : 'ghost'}`)}
          onClick={() => open(button)}
        >
          {t(button.label)}
        </button>
      ))}
    </div>
  )
  if (step.name === 'edit') {
    content = (
      <ResultForm
        pairing={pairing}
        scoring={scoring}
        side={side}
        opponent={opponentName(match)}
        initialDraft={step.draft}
        onCheck={(entry, draft) => setStep({ name: 'review', action: 'report', entry, draft })}
        onCancel={close}
      />
    )
  }
  if (step.name === 'review') {
    const { action, entry, draft } = step
    content = (
      <ReviewStep
        action={action}
        pairing={pairing}
        entry={entry}
        side={side}
        onSend={() => {
          onSend(action, entry)
          close()
        }}
        onBack={() => (draft ? setStep({ name: 'edit', draft }) : close())}
      />
    )
  }
  return <div ref={containerRef}>{content}</div>
}
