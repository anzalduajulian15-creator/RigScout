// Signs in to Xbox on Microsoft's own page. RigWingman only ever gets a pass to read the profile, never the password.
const LOGIN = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/', SCOPE = 'XboxLive.signin offline_access', form = (o) => new URLSearchParams(o).toString();
const isId = (v) => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const WHY = { 2148916233: 'That Microsoft account has no Xbox profile yet. Open the Xbox app once to make one.', 2148916235: 'Xbox is not available in that account\u2019s country.', 2148916236: 'That account needs an adult to confirm its age on xbox.com first.', 2148916237: 'That account needs an adult to confirm its age on xbox.com first.', 2148916238: 'That is a child account. An adult has to add it to a family on xbox.com first.' };
// `ask` sends a request and returns { status, json }.
async function begin(ask, id) {
  const r = await ask(LOGIN + 'devicecode', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ client_id: id, scope: SCOPE }) }), j = r.json || {};
  if (!j.device_code || !/^[A-Z0-9-]{6,12}$/i.test(j.user_code || '')) throw new Error(/AADSTS700016|AADSTS70002|unauthorized_client/.test(JSON.stringify(j)) ? 'Microsoft does not know RigWingman\u2019s app ID yet.' : 'Microsoft did not start the sign-in. Try again in a minute.');
  return { device: j.device_code, code: j.user_code, every: Math.max(3, Math.min(30, +j.interval || 5)), until: Date.now() + Math.min(1800, +j.expires_in || 900) * 1000 };
}
async function wait(ask, id, s, stopped, sleep = (ms) => new Promise((r) => setTimeout(r, ms))) {
  let gap = s.every;
  while (Date.now() < s.until) {
    await sleep(gap * 1000); if (stopped()) throw new Error('Sign-in cancelled.');
    const { json: j = {} } = await ask(LOGIN + 'token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ client_id: id, grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: s.device }) });
    if (j.access_token) return { access: j.access_token, refresh: j.refresh_token || null };
    if (j.error === 'slow_down') gap += 5; else if (j.error !== 'authorization_pending') throw new Error(j.error === 'authorization_declined' ? 'You said no on Microsoft\u2019s page, so nothing was linked.' : 'The sign-in ran out of time. Try again.');
  }
  throw new Error('The sign-in ran out of time. Try again.');
}
async function renew(ask, id, refresh) {
  const { json: j = {} } = await ask(LOGIN + 'token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ client_id: id, grant_type: 'refresh_token', refresh_token: refresh, scope: SCOPE }) });
  if (!j.access_token) { const e = new Error('Your Xbox sign-in ended. Sign in again.'); e.ended = j.error === 'invalid_grant'; throw e; } return { access: j.access_token, refresh: j.refresh_token || refresh };
}
async function enter(ask, access) {
  const post = (u, b) => ask(u, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'x-xbl-contract-version': '1' }, body: JSON.stringify(b) });
  const u = await post('https://user.auth.xboxlive.com/user/authenticate', { RelyingParty: 'http://auth.xboxlive.com', TokenType: 'JWT', Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 'd=' + access } }); if (!u.json || !u.json.Token) throw new Error('Xbox did not accept the sign-in. Try again.');
  const x = await post('https://xsts.auth.xboxlive.com/xsts/authorize', { RelyingParty: 'http://xboxlive.com', TokenType: 'JWT', Properties: { UserTokens: [u.json.Token], SandboxId: 'RETAIL' } }), c = x.json && x.json.DisplayClaims && x.json.DisplayClaims.xui && x.json.DisplayClaims.xui[0];
  if (!x.json || !x.json.Token || !c) throw new Error(WHY[x.json && x.json.XErr] || 'Xbox did not accept the sign-in. Try again.');
  const h = { Authorization: `XBL3.0 x=${c.uhs};${x.json.Token}`, 'x-xbl-contract-version': '2', Accept: 'application/json', 'Accept-Language': 'en-US' };
  return { h, id: /^\d{10,20}$/.test(c.xid || '') ? c.xid : null };
}
async function profile(ask, access) {
  const { h, id } = await enter(ask, access);
  const p = await ask('https://profile.xboxlive.com/users/me/profile/settings?settings=Gamertag,Gamerscore,GameDisplayPicRaw', { headers: h });
  const t = id ? await ask(`https://titlehub.xboxlive.com/users/xuid(${id})/titles/titlehistory/decoration/achievement`, { headers: h }).catch(() => ({})) : {};
  return { profile: p.json, titles: t.json };
}
async function friends(ask, h) {
  const r = await ask('https://peoplehub.xboxlive.com/users/me/people/social/decoration/presenceDetail,detail', { headers: { ...h, 'x-xbl-contract-version': '5' } }); if (r.status === 401 || r.status === 403) { const e = new Error('Xbox did not share your friends list.'); e.stale = r.status === 401; throw e; } if (!r.json || !Array.isArray(r.json.people)) throw new Error('Xbox did not answer. It will try again in a few minutes.'); return r.json;
}
module.exports = { enter, friends, begin, wait, renew, profile, isId };
