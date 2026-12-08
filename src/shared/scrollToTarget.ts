/**
 * Scrolls to an element and highlights it shortly. It may only appear after a navigation, so it is
 * looked for a few times.
 */
export const scrollToTarget = (
  elementId: string,
  onFound?: (element: HTMLElement) => void,
  attemptsLeft = 10,
) => {
  window.setTimeout(() => {
    const targetElement = document.getElementById(elementId)
    if (!targetElement) {
      if (attemptsLeft > 1) {
        scrollToTarget(elementId, onFound, attemptsLeft - 1)
      }
      return
    }
    targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
    targetElement.classList.add('search-target')
    window.setTimeout(() => targetElement.classList.remove('search-target'), 1800)
    onFound?.(targetElement)
  }, 25)
}
