// PINs: numbers only, 4 to 8 of them, and old codes with letters still recognised.
const { cleanPin, isValidPin, isLegacyCode, dotCount } = await import('../src/pin.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

ok(cleanPin('12ab34') === '1234', 'letters are dropped')
ok(cleanPin('1 2-3.4') === '1234', 'spaces and marks are dropped')
ok(cleanPin('123456789') === '12345678', 'stops at 8 numbers')
ok(cleanPin('123456789012', 12) === '123456789012', 'a longer limit is respected')
ok(cleanPin('') === '' && cleanPin(null) === '' && cleanPin(undefined) === '', 'empty stays empty')
ok(cleanPin('١٢٣٤') === '', 'only plain 0 to 9 count')

ok(!isValidPin('123'), 'three numbers is too short')
ok(isValidPin('1234') && isValidPin('12345678'), '4 and 8 numbers are fine')
ok(!isValidPin('123456789'), 'nine numbers is too long')
ok(!isValidPin('12a4') && !isValidPin(''), 'letters or nothing are refused')

ok(isLegacyCode('abcd') && isLegacyCode('12ab'), 'codes with letters are old style')
ok(!isLegacyCode('1234') && !isLegacyCode('') && !isLegacyCode(null), 'number PINs and no code are not')

ok(dotCount(0) === 4 && dotCount(3) === 4 && dotCount(4) === 4, 'four dots to start')
ok(dotCount(6) === 6 && dotCount(8) === 8, 'one more dot per number past four')

console.log(`pin: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
