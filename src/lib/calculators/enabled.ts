/** Which calculator pages exist. The panel can switch each one off. */

export type CalculatorKey = 'emi' | 'eligibility' | 'balanceTransfer'

type Flags = Partial<Record<CalculatorKey, { enabled?: boolean | null } | null>>

export const CALCULATORS = [
  { key: 'emi', href: '/calculators/emi', title: 'EMI calculator', text: 'Monthly payment, total interest and a year by year schedule.' },
  { key: 'eligibility', href: '/calculators/eligibility', title: 'Eligibility calculator', text: 'A rough idea of the loan your income can support.' },
  { key: 'balanceTransfer', href: '/calculators/balance-transfer', title: 'Balance transfer calculator', text: 'What is left of the saving after all charges.' },
] as const satisfies readonly { key: CalculatorKey; href: string; title: string; text: string }[]

export const enabledCalculators = (flags: Flags) => CALCULATORS.filter((c) => flags[c.key]?.enabled !== false)

/** False for a link to a calculator that is switched off, or to the list when all of them are. */
export function isLinkable(href: string, flags: Flags): boolean {
  const path = href.split(/[?#]/)[0]!.replace(/\/$/, '')
  if (path === '/calculators') return enabledCalculators(flags).length > 0
  const tool = CALCULATORS.find((c) => c.href === path)
  return !tool || flags[tool.key]?.enabled !== false
}
