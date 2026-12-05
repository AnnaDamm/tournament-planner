import { t } from '../i18n'

/** The shortcut as the platform writes it, for tooltips. */
export const getUndoShortcutLabel = () => {
  const isMac = /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent)
  return isMac ? '⌘Z' : t('undoShortcutCtrl')
}
