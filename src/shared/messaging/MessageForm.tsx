import styles from './PlayerMessageDialog.module.css'
import sharedStyles from '../../styles/shared.module.css'
import { classNames } from '../../styles/classNames'
import { Send } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { cleanMessageText } from '../../domain/selfReport/messages'
import { MAX_MESSAGE_LENGTH } from '../../domain/selfReport/limits'
import { t, tf } from '../../i18n'

type Props = {
  court?: number
  /** False while no recipient is chosen. */
  hasRecipients: boolean
  onSend: (text: string) => void
}

const getTemplates = (court: number | undefined) => {
  const courtTemplate = court ? [tf('messageTemplateCourt', { court })] : []
  return [
    ...courtTemplate,
    t('messageTemplateDesk'),
    t('messageTemplateStarting'),
    t('messageTemplateReport'),
  ]
}

export function MessageForm({ court, hasRecipients, onSend }: Props) {
  const [text, setText] = useState('')
  const [wasSent, setWasSent] = useState(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const canSend = hasRecipients && cleanMessageText(text) !== ''

  const change = (value: string) => {
    setText(value)
    setWasSent(false)
  }

  const applyTemplate = (template: string) => {
    change(template)
    textRef.current?.focus()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!canSend) {
      return
    }
    onSend(text)
    setText('')
    setWasSent(true)
    textRef.current?.focus()
  }

  return (
    <form className={classNames(styles, 'message-form')} onSubmit={submit}>
      <fieldset className={classNames(styles, 'message-templates')}>
        <legend>{t('messageTemplates')}</legend>
        {getTemplates(court).map((template) => (
          <button
            key={template}
            type="button"
            className={classNames(sharedStyles, 'button ghost')}
            onClick={() => applyTemplate(template)}
          >
            {template}
          </button>
        ))}
      </fieldset>
      <label htmlFor="player-message-text">{t('messageText')}</label>
      <textarea
        id="player-message-text"
        ref={textRef}
        rows={3}
        maxLength={MAX_MESSAGE_LENGTH}
        aria-describedby="player-message-length"
        value={text}
        onChange={(event) => change(event.target.value)}
      />
      <small id="player-message-length">
        {tf('messageLength', { count: text.length, max: MAX_MESSAGE_LENGTH })}
      </small>
      <div className={classNames(styles, 'message-send')}>
        <output>{wasSent && t('messageSent')}</output>
        {/* Stays focusable, so the focus is not lost when the text is cleared. */}
        <button
          type="submit"
          className={classNames(sharedStyles, 'button primary')}
          aria-disabled={!canSend}
        >
          <Send size={16} aria-hidden="true" /> {t('messageSubmit')}
        </button>
      </div>
    </form>
  )
}
