// The vault passphrase and the recovery key (2.14.0). The passphrase wraps the
// data key, a wrong one is refused, a vault from before moves over without the
// data key changing, the recovery key opens it too and survives being typed
// sloppily, and the passphrase rules hold.
import fs from 'node:fs'
import * as cr from '../src/cloud/crypto.js'
import { t } from '../src/i18n.js'

let pass = 0, fail = 0
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('FAIL:', msg) } }
const refused = async (fn) => { try { await fn(); return false } catch { return true } }

const ITER = 1000 // fast for tests; the app uses 600,000
const sample = { id: 'a', amount: 1234, note: 'Made up shop' }

// --- a new vault is wrapped with the passphrase ----------------------------------
const { dataKey, vault } = await cr.createVault('plain orange bicycle', ITER)
ok(vault.wrap === cr.WRAP_PASSPHRASE && cr.vaultWrap(vault) === 'passphrase', 'a new vault says passphrase')
const box = await cr.encryptJson(dataKey, sample)
const opened = await cr.openVault(vault, 'plain orange bicycle')
ok((await cr.decryptJson(opened, box)).amount === 1234, 'the passphrase opens the data key')
ok(await refused(() => cr.openVault(vault, 'plain orange bicycles')), 'a wrong passphrase is refused')

// --- a vault from before 2.14.0 ---------------------------------------------------
const old = await cr.createVault('old password', ITER, cr.WRAP_PASSWORD)
const { wrap: _gone, ...noWrap } = old.vault
ok(cr.vaultWrap(noWrap) === 'password' && cr.vaultWrap(old.vault) === 'password', 'a vault with no wrap counts as the password')
const oldBox = await cr.encryptJson(old.dataKey, sample)
const oldKey = await cr.openVault(noWrap, 'old password')
const moved = await cr.rewrapVault(oldKey, 'quiet harbour lamp', ITER)
ok(moved.wrap === 'passphrase', 'moving it over marks it passphrase')
ok(moved.salt !== old.vault.salt, 'moving it over uses a new salt')
const afterMove = await cr.openVault(moved, 'quiet harbour lamp')
ok((await cr.decryptJson(afterMove, oldBox)).note === 'Made up shop', 'the data from before still opens after the move')
ok(await refused(() => cr.openVault(moved, 'old password')), 'the password no longer opens a moved vault')

// --- the recovery key ------------------------------------------------------------
const rec = await cr.makeRecoveryKey(opened)
ok(/^([0-9A-HJKMNP-TV-Z]{4} ){7}[0-9A-HJKMNP-TV-Z]{4}$/.test(rec.text), `the key is 8 groups of 4 (${rec.text.length} chars)`)
ok(!/[ILOU]/.test(rec.text), 'the key never uses I, L, O or U')
const withRec = { ...vault, ...rec.columns }
const viaKey = await cr.openWithRecoveryKey(withRec, rec.text)
ok((await cr.decryptJson(viaKey, box)).id === 'a', 'the recovery key opens the data key')

const sloppy = rec.text.toLowerCase().replace(/ /g, '').replace(/0/g, 'o').replace(/1/g, 'l')
const dashed = rec.text.replace(/ /g, '-')
ok(!!(await cr.openWithRecoveryKey(withRec, sloppy)), 'lower case, no spaces and O for 0 still work')
ok(!!(await cr.openWithRecoveryKey(withRec, dashed)), 'dashes between the groups still work')

const bytes = cr.randomBytes(cr.RECOVERY_BYTES)
const back = cr.recoveryFromText(cr.recoveryToText(bytes))
ok(back && back.length === 20 && back.every((b, i) => b === bytes[i]), 'text to bytes and back gives the same bytes')

const flip = (s) => (s[0] === '0' ? '1' : '0') + s.slice(1)
ok(await refused(() => cr.openWithRecoveryKey(withRec, flip(rec.text))), 'a wrong recovery key is refused')
ok(await refused(() => cr.openWithRecoveryKey(withRec, rec.text.slice(0, 30))), 'a short recovery key is refused')
ok(cr.recoveryFromText(rec.text.replace(/^./, 'U')) === null, 'a U is never part of a key')
ok(await refused(() => cr.openWithRecoveryKey(vault, rec.text)), 'a vault with no recovery key refuses one')

const rec2 = await cr.makeRecoveryKey(opened)
const withRec2 = { ...vault, ...rec2.columns }
ok(await refused(() => cr.openWithRecoveryKey(withRec2, rec.text)), 'a new recovery key makes the old one stop working')
ok(!!(await cr.openWithRecoveryKey(withRec2, rec2.text)), 'the new recovery key works')

// a new passphrase leaves the recovery key working, since it wraps the same key
const changed = { ...(await cr.rewrapVault(opened, 'silver window garden', ITER)), ...rec2.columns }
ok(!!(await cr.openWithRecoveryKey(changed, rec2.text)), 'the recovery key still works after the passphrase changes')
ok(await refused(() => cr.openVault(changed, 'plain orange bicycle')), 'the old passphrase stops working after a change')

// --- the passphrase rules --------------------------------------------------------
ok(cr.passphraseProblem('short', 'short') === 'passphraseTooShort', 'under 12 characters is too short')
ok(cr.passphraseProblem('plain orange bicycle', 'plain orange bicycl') === 'passphraseNoMatch', 'the two have to match')
ok(cr.passphraseProblem('same as my password', 'same as my password', 'same as my password') === 'passphraseSameAsPassword', 'it cannot be the password')
ok(cr.passphraseProblem('plain orange bicycle', 'plain orange bicycle', 'a password') === null, 'a good passphrase passes')
ok(cr.passphraseProblem('twelve chars', 'twelve chars') === null, 'exactly 12 characters is enough')

// --- every new line is in all five languages -------------------------------------
const src = fs.readFileSync(new URL('../src/i18n.js', import.meta.url), 'utf8')
const keys = ['passphrase', 'passphraseAgain', 'passphraseHint', 'passphraseNote', 'setPassphrase', 'passphraseTooShort', 'passphraseNoMatch', 'passphraseSameAsPassword', 'passphraseNewTitle', 'passphraseNewSub', 'passphraseStep', 'passphraseFormTitle', 'unlockTitle', 'unlockSub', 'unlockButton', 'checking', 'wrongPassphrase', 'forgotPassphrase', 'forgotPassphraseSub', 'useRecoveryKey', 'notYou', 'recoveryKey', 'recoveryEnterSub', 'wrongRecovery', 'afterRecoveryTitle', 'afterRecoverySub', 'recoveryTitle', 'recoverySub', 'copyButton', 'savedIt', 'passphraseCardTitle', 'passphraseCardSub', 'setItNow', 'changePassphrase', 'newRecoveryKey', 'newRecoveryKeyConfirm', 'passphraseIndependent', 'passphraseChanged', 'passphraseSet', 'pinFirst', 'forgotNotePassphrase', 'uploadSub']
for (const k of keys) {
  const line = src.split('\n').find((l) => l.startsWith(`  ${k}: {`))
  const langs = line ? ['en:', 'fr:', "'pt-BR':", 'it:', 'es:'].filter((m) => line.includes(m)).length : 0
  ok(langs === 5, `${k} is in all five languages (${langs})`)
  ok(t('en', k) !== k && !/ [-–—] /.test(t('en', k)), `${k} reads as copy with no dashes`)
}
ok(t('en', 'unlockSub').includes('{email}'), 'the unlock line names the account')
ok(!t('en', 'uploadSub').includes('password'), 'the upload card no longer says the password encrypts it')

console.log(`vaultpassphrase: ${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
