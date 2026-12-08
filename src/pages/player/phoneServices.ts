import { createPlayerApi } from '../../live/playerApi'
import { createRegistrationStore } from '../../live/playerSession'

export const createPhoneServices = () => ({
  api: createPlayerApi((input, init) => fetch(input, init)),
  store: createRegistrationStore(() => window.localStorage),
})

export type PhoneServices = ReturnType<typeof createPhoneServices>
