import type { Round } from '../types'

/**
 * The sport and the scoring rules are fixed as soon as any round exists: generated rounds
 * (brackets, groups) store formats of the sport that was set when they were created.
 */
export const isSportLocked = (rounds: Round[]) => rounds.length > 0
