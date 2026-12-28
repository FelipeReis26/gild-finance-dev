// PINs: numbers only, exactly 6 for a new one; old codes still recognised.
const { cleanPin, isValidPin, isLegacyCode, pinLength, cleanCode, groupKey, resetWaitLeft, afterWrongTry, RESET_TRIES, RESET_WAIT_MS, safeSvgUrl } = await import('../src/pin.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

ok(cleanPin('12ab34') === '1234', 'letters are dropped')
ok(cleanPin('1 2-3.4') === '1234', 'spaces and marks are dropped')
ok(cleanPin('123456789') === '123456', 'stops at 6 numbers')
ok(cleanPin('12345678', 8) === '12345678', 'an older 8 number PIN can still be typed in full')
ok(cleanPin('') === '' && cleanPin(null) === '' && cleanPin(undefined) === '', 'empty stays empty')
ok(cleanPin('١٢٣٤') === '', 'only plain 0 to 9 count')

ok(isValidPin('123456'), 'six numbers is a PIN')
ok(!isValidPin('1234') && !isValidPin('12345'), 'four or five is too short')
ok(!isValidPin('1234567'), 'seven is too long')
ok(!isValidPin('12a456') && !isValidPin(''), 'letters or nothing are refused')

ok(isLegacyCode('abcd') && isLegacyCode('12ab'), 'codes with letters are old style')
ok(!isLegacyCode('1234') && !isLegacyCode('') && !isLegacyCode(null), 'number PINs and no code are not')

ok(pinLength('1234') === 4 && pinLength('12345678') === 8, 'an older PIN gets as many dots as it has')
ok(pinLength('123456') === 6, 'a new PIN gets 6')
ok(pinLength(null) === 6 && pinLength('') === 6 && pinLength('ab12') === 6, 'nothing stored or letters: 6')

// authenticator codes
ok(cleanCode('12 34 56') === '123456', 'a pasted code with spaces is cleaned')
ok(cleanCode('1234567') === '123456', 'a code stops at 6 numbers')
ok(groupKey('JBSWY3DPEHPK3PXP') === 'JBSW Y3DP EHPK 3PXP', 'the key is shown in fours')
ok(groupKey('') === '' && groupKey(null) === '', 'no key, nothing shown')

// Forgot PIN: 5 wrong tries, then a 5 minute wait
let st = null
const t0 = 1_000_000
for (let i = 1; i < RESET_TRIES; i++) {
  st = afterWrongTry(st, t0)
  ok(st.count === i && !resetWaitLeft(st, t0), `try ${i} is counted with no wait`)
}
st = afterWrongTry(st, t0)
ok(resetWaitLeft(st, t0) === RESET_WAIT_MS, 'the fifth wrong try starts the wait')
ok(resetWaitLeft(st, t0 + RESET_WAIT_MS - 1) > 0, 'still waiting just before the end')
ok(resetWaitLeft(st, t0 + RESET_WAIT_MS) === 0, 'the wait ends on time')
const after = afterWrongTry(st, t0 + RESET_WAIT_MS + 1)
ok(after.count === 1 && !after.until, 'after the wait the count starts again')
ok(resetWaitLeft(null) === 0 && resetWaitLeft({}) === 0, 'nothing stored, no wait')

// the QR code from Supabase
const raw = 'data:image/svg+xml;utf-8,<svg fill="#000"><rect/></svg>'
ok(safeSvgUrl(raw) === 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg fill="#000"><rect/></svg>'), 'a raw SVG is encoded')
ok(safeSvgUrl('data:image/png;base64,AAAA') === 'data:image/png;base64,AAAA', 'other images are left alone')
ok(safeSvgUrl('data:image/svg+xml;utf-8,%3Csvg%3E') === 'data:image/svg+xml;utf-8,%3Csvg%3E', 'an encoded SVG is left alone')

console.log(`pin: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
