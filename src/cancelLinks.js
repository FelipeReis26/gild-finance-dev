// Where to cancel a subscription, for the big ones whose page is known.
// Bundled with the app, nothing is looked up. Matched on the shop's words
// as repeat charges see them (lower case, letters and digits only), so
// "NETFLIX.COM 866" and "Netflix" both find Netflix. Only pages that are the
// service's own account or membership page; anything unsure is left out.
const LINKS = [
  [/\bnetflix\b/, 'https://www.netflix.com/cancelplan'],
  [/\bspotify\b/, 'https://www.spotify.com/account/subscription/'],
  [/\bdisney\s?(plus)?\b/, 'https://www.disneyplus.com/account/subscription'],
  [/\byoutube\b/, 'https://www.youtube.com/paid_memberships'],
  [/\bgoogle (play|one|storage)\b/, 'https://play.google.com/store/account/subscriptions'],
  [/\bapple\b|\bitunes\b/, 'https://apps.apple.com/account/subscriptions'],
  [/\bmicrosoft\b|\bxbox\b|\bmsbill\b/, 'https://account.microsoft.com/services'],
  [/\badobe\b/, 'https://account.adobe.com/plans'],
  [/\bdropbox\b/, 'https://www.dropbox.com/account/plan'],
  [/\bplaystation\b|\bsony interactive\b/, 'https://store.playstation.com/subscriptions'],
  [/\bpatreon\b/, 'https://www.patreon.com/settings/memberships'],
  [/\btwitch\b/, 'https://www.twitch.tv/subscriptions'],
  [/\bcrunchyroll\b/, 'https://www.crunchyroll.com/account/membership'],
  [/\bdeezer\b/, 'https://www.deezer.com/account/subscription']
]

const plain = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// { url, host } for a subscription's shop, or null.
export function cancelLinkFor(name) {
  const words = ` ${plain(name)} `
  for (const [pattern, url] of LINKS) {
    if (pattern.test(words)) return { url, host: new URL(url).hostname.replace(/^www\./, '') }
  }
  return null
}
