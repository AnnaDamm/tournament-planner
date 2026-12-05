/**
 * React lets the cancel event (Escape) of a nested dialog bubble to the parent dialog, which
 * would then close the settings page together with the import dialog.
 */
export const isOwnCancel = (event: { target: unknown; currentTarget: unknown }) =>
  event.target === event.currentTarget
