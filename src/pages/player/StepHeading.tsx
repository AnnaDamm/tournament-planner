import { useEffect, useRef, type ReactNode } from 'react'

/** Takes the focus when a step of the entry opens, so it is not lost with the pressed button. */
export function StepHeading({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <h4 id={id} ref={ref} tabIndex={-1}>
      {children}
    </h4>
  )
}
