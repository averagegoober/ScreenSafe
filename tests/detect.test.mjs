import test from 'node:test'
import assert from 'node:assert/strict'
import { sensitive } from '../src/content/detect.ts'
for (const [expected, cases] of [
  [
    true,
    [
      'a+b@example.org',
      '(415) 555-0123',
      '+44 20 7946 0958',
      '555-1234',
      '4155550199',
      '415.555.0123',
    ],
  ],
  [
    false,
    [
      '2026-12-28',
      '12-28-2026',
      'order #123456789012',
      'ORD-1234567890',
      'version 12.345.6789',
      'v123.456.7890',
      '192.168.100.101',
      '@username',
      '12345',
    ],
  ],
])
  for (const s of cases)
    test(s, () => assert.equal(sensitive(s, { email: true, phone: true }), expected))
test('disabled', () =>
  assert.equal(sensitive('a@b.io 4155550199', { email: false, phone: false }), false))
test('email and phone preferences are independent', () => {
  const email = { email: true, phone: false },
    phone = { email: false, phone: true }
  assert(sensitive('User@sub.example.test', email))
  assert(!sensitive('User@sub.example.test', phone))
  assert(sensitive('+1 (415) 555-0123', phone))
  assert(!sensitive('+1 (415) 555-0123', email))
})
test('conservatively mask long text only when detection is enabled', () => {
  const body = 'a'.repeat(20000)
  assert(sensitive(body, { email: true, phone: false }))
  assert(!sensitive(body, { email: false, phone: false }))
})
for (const s of [
  '2026.12.28',
  '2026-12-28 18:15',
  '28.12.2026',
  'Order No. 1234567890',
  'invoice: 123-456-7890',
  'tracking #123456789012',
  'build 123.456.7890',
  '1.2.3-beta.11',
  'v1.20.300.4000',
  '192.168.001.001',
  'User @screen_name',
])
  test('exclude ' + s, () => assert(!sensitive(s, { email: true, phone: true })))
