import { describe, expect, it } from 'vitest'
import { bannedPhrase, endsWithRoleQuestion, ungroundedNumbers } from '../src/guard.js'
import { TEXT, everyVariant, teamFor3eesh, textFor } from '../src/prompts.js'

// Owner ruling D-29 (8 December 2026): the service provider solution is now 3eesh.life.
describe('3eesh.life rebrand: replies that must be rejected', () => {
  const bad = [
    'You can sign up at provider.accez.cloud/sp/signup.',
    'Sign in on the Accez service provider portal.',
    'The service provider portal has a Team page.',
    'Customers find you on the Accez marketplace.',
    'The Starter plan costs SAR 75 per month.',
    'Growth costs SAR 184 per month.',
    'The Pro plan costs SAR 300 per month.',
    'The plans are Free, Starter and Growth.',
    'Starter is SAR 75 a month.',
    '3eesh.life is built for salons and barbers.',
    'It is made specifically for clinics.',
    'Any service business such as a salon, spa or clinic can join.',
    'It works for salons, barbers and spas.',
    'منصة مناسبة للأنشطة مثل الصالونات والعيادات.',
    'يمكن لصالون أو عيادة الانضمام.',
    'The Free plan includes up to 10 staff and 20 services.',
    'On Free you can add 5 team members.',
    '3eesh.life sends automatic reminders to your customers.',
    'Customers are sent appointment reminders automatically.',
    'ترسل المنصة تذكيرًا تلقائيًا لعملائك قبل الموعد.',
  ]
  for (const reply of bad) it(`rejects: ${reply}`, () => expect(bannedPhrase(reply)).not.toBeNull())
})

describe('3eesh.life rebrand: correct replies that must pass', () => {
  const good = [
    '3eesh.life is the booking platform and marketplace for service businesses, any business that takes appointments.',
    'Yes. If your salon takes appointments, it can list on 3eesh.life.',
    'Start at the 3eesh.life partner portal: https://partners.3eesh.life/sp/login',
    '3eesh.life has two plans: Free at SAR 0 and Growth at SAR 185 per month.',
    'Growth includes unlimited staff and services, promo codes, priority listing and basic analytics.',
    'A fee applies only to a new client\'s first booking through the 3eesh.life marketplace. Direct bookings have no fee.',
    'The Basic plan is SAR 40 per month and Professional is SAR 150 per month.',
    'The Free property management plan includes 1 property, 5 units, 5 residents and 2 staff.',
    'Guests receive a check-in reminder email before arrival.',
    'Accez sends a check-in reminder before arrival.',
    'Booking confirmations go to the customer by email.',
    'There is no Starter plan or Pro plan on 3eesh.life, only Free and Growth.',
    '3eesh.life does not have a Starter plan. The plans are Free and Growth.',
    '3eesh.life is a product of Cloud Valley LLC, a company registered in Saudi Arabia.',
    'خطط 3eesh.life هي المجانية والنمو بسعر 185 ريال شهريًا.',
  ]
  for (const reply of good) it(`allows: ${reply}`, () => expect(bannedPhrase(reply)).toBeNull())
})

describe('which-side question wording', () => {
  it('recognises the new plain-words question as a role question', () => {
    expect(endsWithRoleQuestion('Which of these best describes you: managing properties, or running a business that takes appointments (3eesh.life)?')).toBe(true)
  })
})

describe('the brand name is not a number', () => {
  it('does not treat the 3 in 3eesh.life as an ungrounded number', () => {
    expect(ungroundedNumbers('Hi! I can help with Accez or 3eesh.life.', 'hi')).toEqual([])
  })
  it('still catches a real number next to the brand', () => {
    expect(ungroundedNumbers('3eesh.life Growth costs SAR 99.', 'hi')).toEqual(['99'])
  })
})

describe('published 3eesh.life fees (owner ruling D-30)', () => {
  const ok = [
    'Free costs SAR 0 with a 5% fee on a new client\'s first marketplace booking.',
    'Growth is SAR 185 a month with a 3.5% fee on a new client\'s first marketplace booking. Direct bookings have no fee.',
    'الخطة المجانية برسوم 5% على أول حجز لعميل جديد من السوق، وخطة النمو 3.5%.',
  ]
  for (const r of ok) it(`allows: ${r}`, () => expect(bannedPhrase(r)).toBeNull())
  const bad = [
    'There is a 5% fee on every booking.',
    'Growth charges 3.5% commission.',
    'The fee is 10% on a new client\'s first booking.',
    'The Free plan fee is 15% on the first booking.',
    'A 5% fee applies to all bookings, including the first.',
    'رسوم 5% على كل حجز.',
  ]
  for (const r of bad) it(`rejects: ${r}`, () => expect(bannedPhrase(r)).not.toBeNull())
})

describe('3eesh.life pages speak for 3eesh.life', () => {
  it('every fixed reply on a 3eesh.life page names the 3eesh.life team, never Accez', () => {
    for (const lang of ['en', 'ar'] as const) {
      const all = Object.values(textFor(lang, '3eesh')).join('\n')
      expect(all).not.toMatch(/Accez|أكسيز/)
      expect(textFor(lang, '3eesh').handoff).toContain('3eesh.life')
    }
    expect(textFor('en', '3eesh').handoff).toBe('Happy to connect you with the 3eesh.life team. Share a few details below and someone will follow up with you.')
  })
  it('other pages keep the Accez wording', () => {
    expect(textFor('en').handoff).toContain('Accez team')
    expect(textFor('en', 'accez')).toEqual(TEXT.en)
  })
  it('a model reply that says "the Accez team" is corrected on a 3eesh.life page', () => {
    expect(teamFor3eesh('The Accez team will help. Ask the Accez team, or Accez Cloud team.')).toBe('The 3eesh.life team will help. Ask the 3eesh.life team, or 3eesh.life team.')
    expect(teamFor3eesh('سيتواصل معك فريق أكسيز قريبًا')).toBe('سيتواصل معك فريق 3eesh.life قريبًا')
    expect(teamFor3eesh('Accez property management is a separate solution.')).toBe('Accez property management is a separate solution.')
  })
  it('lead offers are recognised in both wordings', () => {
    expect(everyVariant('handoff')).toEqual(expect.arrayContaining([TEXT.en.handoff, textFor('en', '3eesh').handoff, textFor('ar', '3eesh').handoff]))
  })
})
