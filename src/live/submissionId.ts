// `crypto.randomUUID` needs a secure context, which a page on the local network is not.
export const createSubmissionId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}
