import { describe, expect, it } from 'vitest'
import { mergeNotes } from '@/hooks/leads'
import { csvCell, csvRow } from './csv'
import { cleanPagePath, filledTooFast, toLeadData } from './enquiry'
import { clientIp, hashIp } from './ip'
import { enquiryMessage, fillTemplate } from './message'
import { checkAnswers, checkEnquirySteps, checkField, type EnquiryField, type EnquiryStep } from './schema'

const field = (over: Partial<EnquiryField>): EnquiryField => ({
  key: 'x', label: 'X', type: 'text', options: [], required: false, width: 'full', mapsTo: 'none', ...over,
})
const NAME = field({ key: 'name', label: 'Name', mapsTo: 'name', required: true })
const PHONE = field({ key: 'phone', label: 'Mobile', type: 'phone', mapsTo: 'phone', required: true })
const steps = (...extra: EnquiryField[]): EnquiryStep[] => [{ fields: [NAME] }, { fields: [PHONE, ...extra] }]

describe('checkEnquirySteps', () => {
  it('accepts a form with name and phone', () => {
    expect(checkEnquirySteps(steps())).toBe(true)
  })
  it('refuses to lose name or phone, or to make them optional', () => {
    expect(checkEnquirySteps([])).toMatch(/Name/)
    expect(checkEnquirySteps([{ fields: [NAME] }])).toMatch(/Phone/)
    expect(checkEnquirySteps([{ fields: [PHONE] }])).toMatch(/Name/)
    expect(checkEnquirySteps([{ fields: [NAME, { ...PHONE, required: false }] }])).toMatch(/required Phone/)
    expect(checkEnquirySteps([{ fields: [NAME, { ...PHONE, type: 'text' }] }])).toMatch(/type "Phone"/)
  })
  it.each(['PAN number', 'Aadhaar', 'Enter OTP', 'UPI PIN', 'CVV', 'Card number', 'Bank account number', 'IFSC'])(
    'refuses to ask for %s',
    (label) => expect(checkEnquirySteps(steps(field({ label })))).toMatch(/must not ask/),
  )
  it('checks internal names too', () => {
    expect(checkEnquirySteps(steps(field({ key: 'panNumber', label: 'ID' })))).toMatch(/must not ask/)
  })
  it.each(['PIN code', 'Pincode', 'Company name', 'Are you a pensioner?', 'Do you have a credit card?'])('allows %s', (label) =>
    expect(checkEnquirySteps(steps(field({ label })))).toBe(true),
  )
  it('catches duplicate, reserved and malformed names, double targets and empty lists', () => {
    expect(checkEnquirySteps(steps(field({ key: 'name' })))).toMatch(/Two questions/)
    expect(checkEnquirySteps(steps(field({ key: 'consent' })))).toMatch(/used by the website/)
    expect(checkEnquirySteps(steps(field({ key: 'My key' })))).toMatch(/internal name/)
    expect(checkEnquirySteps(steps(field({ key: 'n2', mapsTo: 'name' })))).toMatch(/same lead field/)
    expect(checkEnquirySteps(steps(field({ type: 'select' })))).toMatch(/at least one choice/)
    expect(checkEnquirySteps(steps(field({ type: 'select', mapsTo: 'loanProduct' })))).toBe(true)
  })
})

describe('checkAnswers', () => {
  const read = (data: Record<string, string>) => (key: string) => data[key] ?? ''
  it('keeps only fields of the live form', () => {
    const { values, errors } = checkAnswers(steps(), read({ name: ' Asha  Rao ', phone: '+91 98765-43210', stage: 'approved' }))
    expect(errors).toEqual({})
    expect(values).toEqual({ name: 'Asha Rao', phone: '9876543210' })
  })
  it('reports what is missing or wrong', () => {
    const { errors } = checkAnswers(steps(field({ key: 'mail', type: 'email' })), read({ phone: '12345', mail: 'a@b' }))
    expect(Object.keys(errors).sort()).toEqual(['mail', 'name', 'phone'])
  })
  it('refuses a loan below ₹1 lakh, but not a card limit or an income', () => {
    const loan = field({ key: 'loan', type: 'select', mapsTo: 'loanProduct', options: ['personal-loan', 'credit-card'].map((v) => ({ label: v, value: v })) })
    const form = steps(loan, field({ key: 'amount', type: 'amount', mapsTo: 'amount' }), field({ key: 'income', type: 'amount', mapsTo: 'monthlyIncome' }))
    const answers = { name: 'Asha', phone: '9876543210', loan: 'personal-loan', amount: '99,999', income: '25,000' }
    expect(checkAnswers(form, read(answers)).errors).toEqual({ amount: 'Loans start at ₹1 lakh.' })
    expect(checkAnswers(form, read({ ...answers, amount: '1 lakh' })).errors).toEqual({})
    expect(checkAnswers(form, read({ ...answers, loan: 'credit-card' })).errors).toEqual({})
    expect(checkAnswers(form, read(answers), []).errors).toEqual({})
  })
  it('checks each type', () => {
    expect(checkField(field({ type: 'amount' }), '10 lakh')).toEqual({ value: 1000000 })
    expect(checkField(field({ type: 'amount' }), '-5').error).toBeTruthy()
    expect(checkField(field({ type: 'number' }), '1,200')).toEqual({ value: 1200 })
    expect(checkField(field({ type: 'number' }), '1e999').error).toBeTruthy()
    const choice = field({ type: 'radio', options: [{ label: 'Yes', value: 'yes' }] })
    expect(checkField(choice, 'yes')).toEqual({ value: 'yes' })
    expect(checkField(choice, 'no').error).toBeTruthy()
    expect(checkField(field({}), 'a'.repeat(151)).error).toBeTruthy()
    expect(checkField(field({}), 'a\u0000b\u202Ec')).toEqual({ value: 'a b c' })
    expect(checkField(NAME, '12345').error).toBeTruthy()
    expect(checkField(NAME, 'आशा')).toEqual({ value: 'आशा' })
  })
})

it('toLeadData maps fields, keeps labels and collects the rest', () => {
  const form = steps(
    field({ key: 'loan', type: 'select', mapsTo: 'loanProduct', options: [{ label: 'Home loan', value: 'home-loan' }] }),
    field({ key: 'work', type: 'radio', mapsTo: 'employmentType', options: [{ label: 'Salaried', value: 's' }] }),
    field({ key: 'own', label: 'Own a house?', type: 'radio', options: [{ label: 'Yes', value: 'y' }] }),
  )
  const values = { name: 'Asha', phone: '9876543210', loan: 'home-loan', work: 's', own: 'y' }
  expect(toLeadData(form, values, { 'home-loan': 7 })).toEqual({
    name: 'Asha', phone: '9876543210', loanProduct: 7, employmentType: 'Salaried', answers: { 'Own a house?': 'Yes' },
  })
})

describe('clientIp', () => {
  const h = (xff: string) => new Headers({ 'x-forwarded-for': xff })
  it('ignores entries a visitor can forge', () => {
    expect(clientIp(h('1.1.1.1, 203.0.113.9'), 1)).toBe('203.0.113.9')
    expect(clientIp(h('1.1.1.1, 203.0.113.9, 10.0.0.1'), 2)).toBe('203.0.113.9')
  })
  it('gives nothing without a trusted proxy or with too few entries', () => {
    expect(clientIp(h('1.1.1.1'), 0)).toBeNull()
    expect(clientIp(h('1.1.1.1'), 2)).toBeNull()
    expect(clientIp(new Headers(), 1)).toBeNull()
    expect(clientIp(h('unknown'), 1)).toBeNull()
  })
  it('cleans ports, brackets and mapped addresses', () => {
    expect(clientIp(h('203.0.113.9:4711'), 1)).toBe('203.0.113.9')
    expect(clientIp(h('[2001:db8::1]:80'), 1)).toBe('2001:db8::1')
    expect(clientIp(h('::ffff:203.0.113.9'), 1)).toBe('203.0.113.9')
  })
  it('hashes per network for IPv6 and depends on the secret', () => {
    expect(hashIp('2001:db8:1:2::1', 's')).toBe(hashIp('2001:0db8:1:2:ffff::9', 's'))
    expect(hashIp('2001:db8:1:2::1', 's')).not.toBe(hashIp('2001:db8:1:3::1', 's'))
    expect(hashIp('1.2.3.4', 'a')).not.toBe(hashIp('1.2.3.4', 'b'))
  })
})

describe('csv', () => {
  it.each(['=1+1', '+91 98', '-2', '@SUM(A1)', '\t=1', ' =1', '＝1'])('disarms %j', (v) =>
    expect(csvCell(v).replace(/^"/, '')).toMatch(/^'/),
  )
  it('quotes separators and leaves numbers alone', () => {
    expect(csvCell('a,"b"\nc')).toBe('"a,""b""\nc"')
    expect(csvRow([1, -5, null, 'x'])).toBe('1,-5,,x\r\n')
  })
})

describe('spam and page helpers', () => {
  it('filledTooFast only blocks a believable fast time', () => {
    expect(filledTooFast('1000', 2000)).toBe(true)
    expect(filledTooFast('1000', 9000)).toBe(false)
    for (const odd of ['', 'abc', '99999']) expect(filledTooFast(odd, 2000)).toBe(false)
  })
  it('cleanPagePath keeps the path only', () => {
    expect(cleanPagePath('https://x.in/loans/home-loan?phone=98#a')).toBe('/loans/home-loan')
    expect(cleanPagePath('')).toBeNull()
  })
})

describe('messages', () => {
  it('writes a WhatsApp message from what is known', () => {
    expect(enquiryMessage({ name: 'Asha', loan: 'Home loan', amount: 2500000, city: 'Pune' })).toBe(
      'Hello, I am Asha. I just sent an enquiry on your website. Loan: Home loan, ₹25 lakh. City: Pune. Please tell me the next step.',
    )
    expect(enquiryMessage({})).toBe('Hello. I just sent an enquiry on your website. Please tell me the next step.')
  })
  it('fills templates', () => {
    expect(fillTemplate('Hi {name}, your {loan} {nope}file', { name: 'Asha', loan: 'home loan' })).toBe('Hi Asha, your home loan file')
  })
})

describe('mergeNotes', () => {
  const old = [{ id: '1', text: 'called', author: 'Ravi', at: 't0' }]
  it('stamps new notes and protects old ones from staff', () => {
    const edited = [{ id: '1', text: 'changed', author: 'X', at: 'x' }, { id: '2', text: 'new', author: 'Fake', at: 'x' }]
    expect(mergeNotes(edited, old, 'Asha', false, 'now')).toEqual([...old, { id: '2', text: 'new', author: 'Asha', at: 'now' }])
    expect(mergeNotes([], old, 'Asha', false, 'now')).toEqual(old)
  })
  it('lets an admin correct or remove notes but not their author', () => {
    expect(mergeNotes([{ id: '1', text: 'fixed', author: 'X' }], old, 'Boss', true, 'now')).toEqual([{ ...old[0], text: 'fixed' }])
    expect(mergeNotes([], old, 'Boss', true, 'now')).toEqual([])
  })
})
