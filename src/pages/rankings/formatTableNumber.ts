/**
 * A number of the ranking table in the notation of the language: at most two decimals, a decimal
 * comma in German and no thousands separator, so "0,5" and "10,5" instead of "0.5" and "10.5".
 */
export const formatTableNumber = (value: number, language: string) =>
  new Intl.NumberFormat(language, { maximumFractionDigits: 2, useGrouping: false }).format(value)

/**
 * A difference with its sign: "+1,5", "-3" or "0". A value that rounds to zero is "0", never
 * "-0" or "+0".
 */
export const formatTableDifference = (value: number, language: string) =>
  new Intl.NumberFormat(language, {
    maximumFractionDigits: 2,
    useGrouping: false,
    signDisplay: 'exceptZero',
  }).format(value)
