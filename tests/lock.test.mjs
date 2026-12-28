// The lock screen's wrong PIN limit, the "Lock again" choice and the list of
// authenticators for two step sign in.
const store = new Map()
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
const { afterWrongPin, lockWaitLeft, LOCK_TRIES, LOCK_WAITS_MS, formatWait, relockAfterMs, RELOCK_CHOICES, RELOCK_DEFAULT, listAuthenticators, nextFactorName } = await import('../src/pin.js')
const { getRelock, setRelock, readLockTries, saveLockTries } = await import('../src/lockPrefs.js')
let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }

// 5 wrong, wait 5 minutes; 5 more, 15 minutes; then an hour, and it stays at an hour
const t0 = 10_000_000
let st = null
let now = t0
const fiveWrong = () => { for (let i = 0; i < LOCK_TRIES; i++) st = afterWrongPin(st, now) }
for (let i = 1; i < LOCK_TRIES; i++) {
  st = afterWrongPin(st, now)
  ok(st.count === i && !lockWaitLeft(st, now), `wrong PIN ${i} is counted with no wait`)
}
st = afterWrongPin(st, now)
ok(lockWaitLeft(st, now) === LOCK_WAITS_MS[0] && LOCK_WAITS_MS[0] === 5 * 60000, 'the fifth wrong PIN starts a 5 minute wait')
const during = afterWrongPin(st, now + 1000)
ok(during === st, 'a try during the wait changes nothing')
now += LOCK_WAITS_MS[0]
ok(lockWaitLeft(st, now) === 0, 'the wait ends on time')
st = afterWrongPin(st, now)
ok(st.count === 1 && !st.until, 'after the wait the count starts again')
for (let i = 1; i < LOCK_TRIES; i++) st = afterWrongPin(st, now)
ok(lockWaitLeft(st, now) === 15 * 60000, 'the second run of 5 waits 15 minutes')
now += LOCK_WAITS_MS[1]
fiveWrong()
ok(lockWaitLeft(st, now) === 60 * 60000, 'the third run waits an hour')
now += LOCK_WAITS_MS[2]
fiveWrong()
ok(lockWaitLeft(st, now) === 60 * 60000, 'and it never goes past an hour')
ok(lockWaitLeft(null) === 0 && lockWaitLeft({}) === 0, 'nothing stored, no wait')
ok(afterWrongPin(null, t0).count === 1, 'a first wrong PIN with nothing stored')

// stored on the device, cleared by unlocking
saveLockTries({ count: 2, strikes: 1, until: 0 })
ok(readLockTries().count === 2 && readLockTries().strikes === 1, 'the count is kept')
saveLockTries(null)
ok(readLockTries() === null && !store.has('ft_lock_tries'), 'unlocking clears it')
store.set('ft_lock_tries', '{not json')
ok(readLockTries() === null, 'a damaged value reads as nothing')

// the countdown
ok(formatWait(5 * 60000) === '5:00', '5 minutes')
ok(formatWait(299_001) === '5:00' && formatWait(299_000) === '4:59', 'rounds up to the next second')
ok(formatWait(15 * 60000) === '15:00', '15 minutes')
ok(formatWait(60 * 60000) === '1:00:00', 'an hour')
ok(formatWait(59_000) === '0:59' && formatWait(0) === '0:00' && formatWait(-5) === '0:00', 'under a minute and done')

// Lock again
ok(RELOCK_DEFAULT === 'always' && relockAfterMs('always') === 10_000, 'every time has 10 seconds of grace')
ok(relockAfterMs('1m') === 60_000 && relockAfterMs('5m') === 300_000, '1 and 5 minutes')
ok(relockAfterMs(undefined) === 10_000 && relockAfterMs('nonsense') === 10_000, 'anything else is every time')
ok(Object.keys(RELOCK_CHOICES).join() === 'always,1m,5m', 'three choices, in order')
ok(getRelock() === 'always', 'nothing chosen yet is every time')
setRelock('5m')
ok(getRelock() === '5m', 'a choice is kept')
setRelock('10h')
ok(getRelock() === '5m', 'an unknown choice is ignored')
store.set('ft_relock', 'junk')
ok(getRelock() === 'always', 'a damaged value reads as every time')

// authenticators
const factors = [
  { id: 'b', factor_type: 'totp', status: 'verified', created_at: '2027-01-02T10:00:00Z', friendly_name: 'Gild 2' },
  { id: 'x', factor_type: 'totp', status: 'unverified', created_at: '2027-01-03T10:00:00Z', friendly_name: 'Gild 3' },
  { id: 'a', factor_type: 'totp', status: 'verified', created_at: '2026-12-28T10:00:00Z', friendly_name: 'Gild' },
  { id: 'p', factor_type: 'phone', status: 'verified', created_at: '2026-01-01T10:00:00Z', friendly_name: 'Phone' }
]
const list = listAuthenticators(factors)
ok(list.map((f) => f.id).join() === 'a,b', 'only finished authenticator apps, oldest first')
ok(list[0].number === 1 && list[1].number === 2, 'numbered in order')
ok(list[0].addedAt === '2026-12-28T10:00:00Z', 'with the day each was added')
ok(listAuthenticators(null).length === 0 && listAuthenticators([]).length === 0, 'none')
ok(factors[0].id === 'b', "the list Supabase gave isn't reordered")
ok(nextFactorName([]) === 'Gild', 'the first is called Gild')
ok(nextFactorName(factors) === 'Gild 4', 'later ones get a name not used yet')
ok(nextFactorName([{ friendly_name: 'Gild' }]) === 'Gild 2', 'the second')
ok(nextFactorName([{ friendly_name: 'Gild 2' }]) === 'Gild', 'a free first name is used again')

console.log(`lock: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
