import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

type QrCodeState = { text: string; dataUrl: string; failed: boolean }

/** The QR code of a text as an image URL, generated locally; null while it is being drawn. */
export const useQrCode = (text: string) => {
  const [qrCode, setQrCode] = useState<QrCodeState>({ text: '', dataUrl: '', failed: false })

  useEffect(() => {
    // Always dark on white, also in dark mode: scanners need the contrast.
    void QRCode.toDataURL(text, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#17201d', light: '#ffffff' },
    })
      .then((dataUrl) => setQrCode({ text, dataUrl, failed: false }))
      .catch(() => setQrCode({ text, dataUrl: '', failed: true }))
  }, [text])

  return qrCode.text === text ? qrCode : null
}
