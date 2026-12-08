import { locale } from '../../i18n'

const dateAndTime = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
const timeOnly = new Intl.DateTimeFormat(locale, { timeStyle: 'short' })

const format = (formatter: Intl.DateTimeFormat, value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : formatter.format(date)
}

export const formatDateTime = (value: string) => format(dateAndTime, value)
export const formatClockTime = (value: string) => format(timeOnly, value)
