import { describe, expect, it, vi } from 'vitest'
import { handOnFocus } from './useFocusFallback'

const inside = {} as Node
const element = { contains: (node: Node | null) => node === inside }

describe('focus of a disappearing element', () => {
  it('is handed on only when it is inside', () => {
    const onGone = vi.fn()

    handOnFocus(element, {} as Node, onGone)
    handOnFocus(null, inside, onGone)
    expect(onGone).not.toHaveBeenCalled()

    handOnFocus(element, inside, onGone)
    expect(onGone).toHaveBeenCalledOnce()
  })
})
