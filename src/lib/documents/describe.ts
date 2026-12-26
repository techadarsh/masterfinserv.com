import { formatINR, formatLakhCrore } from '@/lib/format'
import type { Details, Values } from './form'

export type DetailSection = { title: string; rows: [label: string, value: string][] }

const span = (v: Values, key: string): string => {
  const part = (n: string | undefined, word: string) => (n && n !== '0' ? `${n} ${word}${n === '1' ? '' : 's'}` : '')
  return [part(v[`${key}Years`], 'year'), part(v[`${key}Months`], 'month')].filter(Boolean).join(' ') || (v[`${key}Years`] ? 'Less than 1 month' : '')
}

/** The details as a bank officer reads them. The same list makes the page, the PDF and the panel. */
export function describeDetails(d: Details): DetailSection[] {
  const { about = {}, contact = {}, home = {}, work = {}, loan = {} } = d
  const mobile = (m?: string) => (m ? `+91 ${m.slice(0, 5)} ${m.slice(5)}` : '')
  const place = (address?: string, pin?: string) => (address ? [address, pin && `PIN ${pin}`].filter(Boolean).join('\n') : '')
  const current = place(home.currentAddress, home.currentPin)
  const amount = Number(loan.amount)
  const sections: DetailSection[] = [
    {
      title: 'Loan',
      rows: [
        ['Loan amount', loan.amount ? `${formatINR(amount)} (${formatLakhCrore(amount)})` : ''],
        ['Tenure', loan.tenureYears ? `${loan.tenureYears} ${loan.tenureYears === '1' ? 'year' : 'years'}` : ''],
      ],
    },
    {
      title: 'Applicant',
      rows: [
        ['Full name', about.fullName ?? ''],
        ["Father's name", about.fatherName ?? ''],
        ["Mother's name", about.motherName ?? ''],
        ['Marital status', about.maritalStatus ?? ''],
        ['Highest qualification', about.qualification ?? ''],
      ],
    },
    {
      title: 'Contact',
      rows: [
        ['Mobile', mobile(contact.mobile)],
        ['Aadhaar-registered mobile', mobile(contact.aadhaarSame === 'yes' ? contact.mobile : contact.aadhaarMobile)],
        ['Personal email', contact.personalEmail ?? ''],
        ['Official email', contact.officialEmail ?? ''],
      ],
    },
    {
      title: 'Home',
      rows: [
        ['Present home', home.residence ?? ''],
        ['Current address', current],
        ['At this address since', home.sinceMonth ? `${home.sinceMonth} ${home.sinceYear}` : ''],
        ['Years in current city', home.cityYears === '0' ? 'Less than 1' : (home.cityYears ?? '')],
        ['Permanent address', home.permanentSame === 'yes' ? 'Same as current address' : (home.permanentAddress ?? '')],
      ],
    },
    {
      title: 'Work',
      rows: [
        ['Current work experience', span(work, 'currentWork')],
        ['Total work experience', span(work, 'totalWork')],
        ['Office address', place(work.officeAddress, work.officePin)],
      ],
    },
  ]
  return sections.map((s) => ({ ...s, rows: s.rows.filter(([, value]) => value) })).filter((s) => s.rows.length)
}
