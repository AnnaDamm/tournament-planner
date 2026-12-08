import { createPlayerApi } from '../../live/playerApi'
import { createRegistrationStore } from '../../live/playerSession'
import { createReportOutbox } from '../../live/reportOutbox'
import { createReportSender } from '../../live/reportSender'
import { createSubmissionId } from '../../live/submissionId'

const schedule = (callback: () => void, delayMs: number) => {
  const timer = window.setTimeout(callback, delayMs)
  return () => window.clearTimeout(timer)
}

export const createPhoneServices = () => {
  const api = createPlayerApi((input, init) => fetch(input, init))
  const getStorage = () => window.localStorage
  return {
    api,
    store: createRegistrationStore(getStorage),
    sender: createReportSender({
      api,
      outbox: createReportOutbox(getStorage),
      createSubmissionId,
      now: Date.now,
      schedule,
    }),
  }
}

export type PhoneServices = ReturnType<typeof createPhoneServices>
