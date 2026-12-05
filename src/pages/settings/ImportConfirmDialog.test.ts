import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { t } from '../../i18n'
import { ImportConfirmDialog } from './ImportConfirmDialog'

const html = renderToStaticMarkup(
  createElement(ImportConfirmDialog, {
    currentName: 'Cup <A>',
    importedName: 'Cup B',
    onChoose: () => {},
    onClose: () => {},
  }),
)

describe('ImportConfirmDialog', () => {
  it('is a labelled, described dialog that names both tournaments', () => {
    expect(html).toContain('aria-labelledby="import-confirm-title"')
    expect(html).toContain('aria-describedby="import-confirm-description"')
    expect(html).toContain('Cup &lt;A&gt;')
    expect(html).toContain('Cup B')
  })

  it('offers import as new, replace and cancel', () => {
    expect(html).toContain(t('importAsNew'))
    expect(html).toContain(t('importReplace'))
    expect(html).toContain(t('cancel'))
    // The labelled buttons need no tooltip, which would be clipped at the dialog edge.
    expect(html).not.toContain(`title="${t('importAsNew')}"`)
  })
})
