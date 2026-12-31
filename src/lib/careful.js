// Warns about common tricks in private messages. It runs on your PC only, because nobody else can read them.
const { linkAllowed } = require('./guard');
const LINK = /(?:https?:\/\/|www\.)[^\s]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|info|biz|xyz|ru|cn|io|gg|ly|click|shop|site|dev|gifts?|cc|su|gl|tk|ml|club|vip|website|icu|zip|mov|space|tech)\b[^\s]*/gi;
const RULES = [
  [/\b(sign.?in|log.?in|verification|verify|steam.?guard|2fa|recovery|security|one.?time|six.?digit|6.?digit)\b.{0,25}\bcode\b|\bcode\b.{0,25}\b(from your (email|phone)|you (just )?(got|received)|sent (to )?you)\b|\b(send|tell|give|need|what'?s|what is)\b.{0,20}\b(password|pass word|login details)\b/i, 'Never share a password or a code, even with a friend. Their account may have been stolen.'],
  [/\b(gift ?cards?|cash ?app|venmo|paypal|crypto|bitcoin|wire transfer|v-?bucks?|robux)\b.{0,60}\b(send|buy|need|free|double|give|code|pay)\b|\b(send|buy|need|free|double|give|pay)\b.{0,60}\b(gift ?cards?|cash ?app|venmo|paypal|crypto|bitcoin|wire transfer|v-?bucks?|robux)\b/i, 'Asking for money or gift cards is a common scam. Check with them in person or on a call first.'],
  [/\b(how old are you|your (home )?address|where do you live|what school|which school|home alone|(don'?t|do not|dont) tell (your )?(mom|mum|dad|parents?|anyone)|our (little )?secret|send (me )?(a )?(pic|pics|picture|pictures|photo|photos|selfie|selfies)( of (you|yourself|ur))?|meet (up )?(in person|irl|alone))\b/i, 'You never have to share where you live, your age, or photos. If this feels wrong, press Report and tell someone you trust.'],
];
function careful(text) {
  const t = String(text || '').normalize('NFKC'); for (const [re, say] of RULES) if (re.test(t)) return say;
  for (const m of t.match(LINK) || []) { const u = m.replace(/[),.!?]+$/, ''); if (!linkAllowed(/^https?:/i.test(u) ? u.replace(/^http:/i, 'https:') : 'https://' + u)) return 'RigWingman does not know this link, so it cannot be clicked here. Do not sign in anywhere it leads.'; }
  return null;
}
module.exports = { careful };
