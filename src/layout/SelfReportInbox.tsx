import { useSelfReportInbox } from '../live/useSelfReportInbox'
import type { LocalMasterConfig } from '../liveSharing'

/** Renders nothing; it keeps the organiser's inbox connected on every page. */
export function SelfReportInbox({ session }: { session: LocalMasterConfig }) {
  useSelfReportInbox(session)
  return null
}
