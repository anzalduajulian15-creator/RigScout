// Turns raw connection numbers into plain answers. No network access here, so all of it can be tested.
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
// Jitter: how much each reply differs from the one before it.
function pingStats(list) {
  const good = (list || []).filter((x) => x != null && x >= 0), n = (list || []).length;
  if (!good.length) return { ping: null, jitter: null, loss: n ? 100 : null };
  return { ping: median(good), jitter: avg(good.slice(1).map((v, i) => Math.abs(v - good[i]))) || 0, loss: Math.round((1 - good.length / n) * 1000) / 10 };
}
const RANK = { great: 3, ok: 2, poor: 1, no: 0 };
function uses(r) {
  // The nearest game region says more about games than the nearest web server does.
  const ping = r.gamePing ?? r.ping, j = r.jitter ?? 0, loss = r.loss ?? 0, d = r.down, u = r.up;
  const grade = (great, ok, poor) => (great ? 'great' : ok ? 'ok' : poor ? 'poor' : 'no'), know = (v) => v != null;
  const out = [];
  const add = (id, name, why, g) => out.push({ id, name, why, grade: g });
  if (know(ping)) {
    add('shooter', 'Competitive shooters', 'Valorant, Counter-Strike 2, Apex', grade(ping <= 40 && j <= 8 && loss < 0.5, ping <= 70 && j <= 20 && loss <= 1, ping <= 120 && loss <= 4));
    add('casual', 'Casual and co-op games', 'Minecraft, Helldivers 2, MMOs', grade(ping <= 80 && j <= 20 && loss <= 1, ping <= 130 && j <= 40 && loss <= 2.5, ping <= 220 && loss <= 6));
    if (know(d)) add('cloud', 'Cloud gaming', 'GeForce NOW, Xbox Cloud Gaming', grade(d >= 45 && ping <= 40 && j <= 10 && loss < 0.5, d >= 25 && ping <= 80 && loss <= 1, d >= 15 && ping <= 100));
  }
  if (know(u)) add('stream', 'Streaming your gameplay', 'Twitch, YouTube', grade(u >= 12 && loss < 0.5, u >= 7 && loss <= 1, u >= 4));
  if (know(d)) add('video', 'Watching 4K video', 'Netflix, YouTube', grade(d >= 40, d >= 16, d >= 6));
  if (know(d) && know(u) && know(ping)) add('calls', 'Video and voice calls', 'Discord, Zoom', grade(u >= 4 && d >= 8 && ping <= 100 && loss < 1, u >= 1.5 && d >= 3 && loss <= 2.5, u >= 0.6));
  return out;
}
const STEP = {
  cable: ['Plug the PC into your router with a network cable. It fixes most lag by itself.', 'If a cable cannot reach, a powerline or MoCA adapter uses the wires already in your walls.'],
  wifi: ['Move the PC or the router so there are fewer walls between them.', 'Keep the router off the floor and away from microwaves and metal.', 'Connect to your router\u2019s 5 GHz or 6 GHz network if it lists more than one.'],
};
const NET = ['screen', 'network', 'Open Network settings'];
function problems(r) {
  const L = [], add = (id, level, title, why, steps, actions, time, skill = 'Easy', cost = 'Free') => L.push({ id: 'net-' + id, level, title, why, steps, actions: actions || [], time, skill, cost });
  const wifi = r.type === 'Wi-Fi', local = (r.routerPing != null && r.routerPing > 12) || (r.routerJitter != null && r.routerJitter > 8) || (r.routerLoss > 1 && r.routerLoss < 100);
  if (r.ping == null && r.gamePing == null) add('down', 'bad', 'RigWingman could not reach the internet', r.routerPing != null ? 'Your PC can reach your router, so the problem is between the router and your provider.' : 'Your PC may not be connected to your router.', ['Check whether other devices in your home are online.', 'Unplug the router and modem for 30 seconds, then plug them back in and wait three minutes.', 'If nothing is online, check your provider\u2019s outage page using phone data.'], [NET], '5 min');
  if (local) add('local', 'bad', wifi ? 'Your Wi-Fi is causing lag' : 'Lag starts inside your home', `Replies from your own router ${r.routerLoss > 1 ? `went missing ${r.routerLoss}% of the time` : `took ${Math.round(r.routerPing)} ms and vary by ${Math.round(r.routerJitter || 0)} ms`}. That should be close to 1 ms on a cable and under 10 ms on Wi-Fi.`, wifi ? [...STEP.cable, ...STEP.wifi] : ['Try another network cable and another port on the router.', 'Restart the router.', 'Update your network driver from the motherboard maker\u2019s site.'], [NET], '10 min');
  else if (r.loss > 0.5 && r.loss < 100) add('loss', r.loss > 2 ? 'bad' : 'warn', `${r.loss}% of your data goes missing`, 'Your router answers fine, so the loss happens on your provider\u2019s side. In games it looks like players skipping around.', ['Restart your modem and router.', 'Run this test at a quiet hour. If loss only appears in the evening, the provider\u2019s network is crowded.', 'Contact your provider and quote these numbers.'], [], '10 min');
  if (r.loadedPing != null && r.ping != null && r.loadedPing - r.ping > 50) add('bloat', r.loadedPing - r.ping > 150 ? 'bad' : 'warn', 'Games lag when someone is downloading', `Your ping jumps from ${Math.round(r.ping)} to ${Math.round(r.loadedPing)} ms while the connection is busy.`, ['Look in your router\u2019s settings for QoS or SQM and turn it on. If it asks for speeds, enter about 90% of the results here.', 'Until then, pause downloads and cloud backups while you play.', 'In Steam, open Settings, Downloads, and set a schedule or a speed limit.'], [], '15 min', 'Some care');
  if (r.signal != null && r.signal < 60) add('signal', r.signal < 40 ? 'bad' : 'warn', `Wi-Fi signal is weak (${r.signal}%)`, 'A weak signal means retries, and retries mean lag.', [...STEP.wifi, ...STEP.cable], [NET], '10 min');
  if (r.band === '2.4 GHz') add('band', 'warn', 'You are on the slower 2.4 GHz Wi-Fi', 'It reaches further but is slower, and neighbours and Bluetooth crowd it.', ['Open your Wi-Fi list and look for a second network from your router, often ending in 5G.', 'If there is only one name, look for band steering in the router\u2019s settings.'], [NET], '3 min');
  if (r.type === 'Cable' && r.linkMbps === 100) add('port', 'warn', 'Your network cable is stuck at 100 Mbps', 'Most PCs and routers can do ten times that. A damaged or old cable is the usual cause.', ['Swap the cable for one marked Cat 5e or Cat 6.', 'Try a different port on the router.'], [NET], '5 min', 'Easy', null);
  if (r.vpn) add('vpn', 'info', 'A VPN is on', 'It sends your games on a longer route, which usually adds ping.', ['Turn the VPN off while you play, or let your games skip it if the VPN app allows that.'], [], '1 min');
  if (!local && r.gamePing != null && r.gamePing > 90) add('far', 'info', `The nearest game region is ${Math.round(r.gamePing)} ms away`, 'Distance adds ping that no setting can remove.', ['In each game, choose the region with the lowest number in the list on this page.', 'If you use satellite or mobile internet, cable or fibre will help the most if you can get it.'], [], '2 min');
  if (r.down != null && r.down < 10) add('slow', 'warn', `Downloads are slow (${r.down.toFixed(1)} Mbps)`, 'Playing needs very little, but big games will take a long time to install.', ['Test again with a cable to rule out Wi-Fi.', 'Compare the result with the plan you pay for, and contact your provider if it is far below.'], [], '10 min');
  const o = { bad: 0, warn: 1, info: 2 }; return L.sort((a, b) => o[a.level] - o[b.level]);
}
function judge(r) {
  const u = uses(r), g = (id) => RANK[(u.find((x) => x.id === id) || {}).grade] ?? -1, bloat = r.loadedPing != null && r.ping != null && r.loadedPing - r.ping > 150;
  const s = g('shooter'), c = g('casual');
  let v = s < 0 ? ['bad', 'No internet connection', 'RigWingman could not reach the internet.'] : s === 3 ? ['good', 'Great for gaming', 'Fast replies and a steady connection. Even competitive shooters will feel right.'] : s === 2 ? ['good', 'Good for gaming', 'Most games will feel smooth. Very serious competitive players may want a lower ping.'] : c >= 2 ? ['warn', 'Fine for casual games', 'Slower games will play well. Fast shooters may feel a little behind.'] : c === 1 ? ['warn', 'Expect some lag', 'Online games will work, with delays you can notice.'] : ['bad', 'Rough for online games', 'Expect lag and rubber-banding until the problems below are fixed.'];
  if (v[0] === 'good' && bloat) v = ['warn', 'Great until someone downloads', 'Games feel fine on a quiet connection, then lag as soon as it gets busy.'];
  const hours = r.down ? (100 * 8000) / r.down / 3600 : null;
  return { level: v[0], title: v[1], text: v[2], uses: u, problems: problems(r), gameTime: hours == null ? null : hours < 1 ? `${Math.max(1, Math.round(hours * 60))} min` : `${hours < 10 ? hours.toFixed(1) : Math.round(hours)} hours` };
}
module.exports = { pingStats, judge, median };
