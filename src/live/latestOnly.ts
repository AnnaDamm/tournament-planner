/** Passes on only the answer of the request that was started last. */
export const createLatestOnly = () => {
  let latest = 0
  return <Answer>(request: Promise<Answer>, onAnswer: (answer: Answer) => void) => {
    latest += 1
    const started = latest
    return request.then((answer) => {
      if (started === latest) {
        onAnswer(answer)
      }
    })
  }
}
