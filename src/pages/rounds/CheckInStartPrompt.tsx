import { CheckInStartDialog } from './CheckInStartDialog'
import type { useCheckInStart } from './useCheckInStart'

type Props = {
  checkInStart: ReturnType<typeof useCheckInStart>
}

/** The question before a start while participants are not checked in. */
export function CheckInStartPrompt({ checkInStart }: Props) {
  const { pending, confirm, startWithEveryone, close } = checkInStart
  if (!pending) {
    return null
  }
  return (
    <CheckInStartDialog
      names={pending.names}
      canWithdraw={pending.canWithdraw}
      onConfirm={confirm}
      onStartWithEveryone={startWithEveryone}
      onClose={close}
    />
  )
}
