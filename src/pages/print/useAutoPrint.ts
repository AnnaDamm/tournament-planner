import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Opens the print dialog once when the page was opened from the print menu (?autoprint=1).
 * The parameter is removed afterwards, so reloading the page does not print again.
 */
export const useAutoPrint = (ready: boolean) => {
  const [searchParams, setSearchParams] = useSearchParams()
  const hasPrinted = useRef(false)
  const wantsPrint = searchParams.get('autoprint') === '1'

  useEffect(() => {
    if (!wantsPrint || !ready || hasPrinted.current) {
      return
    }
    hasPrinted.current = true
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('autoprint')
    setSearchParams(nextParams, { replace: true })
    // Let the page render first; the print dialog would otherwise show an empty preview. The
    // timer is not cleared on cleanup: removing the parameter above re-runs this effect.
    window.setTimeout(() => window.print(), 100)
  }, [ready, searchParams, setSearchParams, wantsPrint])
}
