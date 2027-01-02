const { linkAllowed } = require('./guard');
const { findGpus, matchCpu } = require('./match');
// Each sign is turned back once, in one go, so "&amp;lt;" stays the text "&lt;" and never becomes a tag.
const SIGNS = { __proto__: null, nbsp: ' ', amp: '&', quot: '"', ldquo: '"', rdquo: '"', rsquo: "'", '#39': "'", '#039': "'", reg: '', trade: '', lt: '<', gt: '>' };
const text = (html) => String(html || '').slice(0, 20000).replace(/<br\s*\/?>|<\/li>|<\/p>/gi, '\n').replace(/<[^<>]{0,2000}>/g, '').replace(/&(#?\w{2,6});/g, (m, n) => (n in SIGNS ? SIGNS[n] : m));
function parseReq(html) {
  const t = text(html), line = (re) => { const m = re.exec(t); return m ? m[1].trim() : ''; };
  const graphics = line(/Graphics:\s*([^\n]+)/i), cpu = line(/Processor:\s*([^\n]+)/i), mem = line(/Memory:\s*([^\n]+)/i), disk = line(/(?:Storage|Hard Drive|Hard Disk Space):\s*([^\n]+)/i);
  const size = (s) => { const m = /([\d.]+)\s*(GB|MB)/i.exec(s); return m ? (/mb/i.test(m[2]) ? +m[1] / 1024 : +m[1]) : null; };
  // When several cards are listed as equals, the NVIDIA one is the steadiest reference.
  const cards = findGpus(graphics), card = cards.find((c) => /^(rtx|gtx|gt) /.test(c.key)) || cards[0] || null;
  let chip = null;
  for (const part of cpu.split(/\s*(?:\/|,|\||\bor\b|;)\s*/i)) { chip = matchCpu(part); if (chip) break; }
  return { graphics, cpu, card, chip, ram: size(mem), gb: size(disk) };
}
function gameFromSteam(id, d, builtIn) {
  const r = d.pc_requirements || {}, min = parseReq(r.minimum), rec = parseReq(r.recommended), b = builtIn || {};
  const p = d.price_overview;
  return {
    name: d.name, appid: String(id), image: d.header_image || null,
    minGpu: min.card || b.minGpu || null, recGpu: rec.card || b.recGpu || min.card || null, minCpu: min.chip || b.minCpu || null, recCpu: rec.chip || b.recCpu || min.chip || null,
    minRam: min.ram || b.minRam || null, recRam: rec.ram || b.recRam || null, gb: rec.gb || min.gb || b.gb || null, target: b.target || 60,
    asks: { min: { gpu: min.graphics, cpu: min.cpu }, rec: { gpu: rec.graphics, cpu: rec.cpu } },
    price: d.is_free ? 'Free' : p ? p.final_formatted : null, off: p ? p.discount_percent : 0, live: true,
  };
}
const KINDS = [
  ['Laptop', /\blaptop\b|\bnotebook\b/i], ['Prebuilt PC', /prebuilt|gaming pc\b|gaming desktop|\bmac (mini|studio)\b|\bmini[- ]?pc\b|\bdesktop( pc| computer)?:/i],
  ['Monitor', /\bmonitor\b|\boled display\b|\bultrawide\b/i],
  ['Graphics card', /\b(rtx|gtx|rx)\s*\d{4}|graphics card|\bgpu\b|radeon|geforce|\barc b\d/i],
  ['Processor', /\bryzen\b|\bcore (ultra|i[3579])|\bcpu\b|processor/i],
  ['Storage', /\bssd\b|\bnvme\b|\bhard drive\b|\bhdd\b/i], ['Memory', /\bddr[45]\b|\bram kit\b/i],
  ['Motherboard', /motherboard|\b[bxz]\d{3}e?\b.*(atx|wifi)/i], ['Power supply', /power supply|\bpsu\b/i],
  ['Cooling', /cpu cooler|\baio\b|liquid cooler|case fan/i], ['Case', /\b(atx|tower|pc) case\b/i],
  ['Gear', /gaming (mouse|keyboard|headset|chair)|mechanical keyboard/i],
];
// The price to pay, never the amount saved: "Save $400 on" and "$65 off" are not prices.
function salePrice(title) {
  const m$ = String.raw`\$\s?\d+(?:,\d{3})*(?:\.\d+)?`;
  const t = title.replace(new RegExp(`(?:sav(?:e|es|ing)|shav(?:e|es|ing)|cuts?|slash(?:es)?|knocks?|drops? by)\\s+(?:up to\\s+|over\\s+|almost\\s+|nearly\\s+)?${m$}`, 'gi'), ' ').replace(new RegExp(`${m$}\\)?\\s*(?:off\\b|price (?:cut|drop)|discount|savings?|cents|per\\b|/|less\\b|rebate|gift)`, 'gi'), ' ').replace(new RegExp(`(?:was|from|down from|instead of|worth|reg\\.?)\\s+${m$}`, 'gi'), ' ');
  const all = (t.match(new RegExp(m$, 'g')) || []).filter((x) => +x.replace(/[^\d.]/g, '') >= 5);
  return all.length === 1 ? all[0].replace(/\s/, '') : null;
}
function parseFeed(xml, source) {
  const out = [];
  // Cut items out by position and cap each one, so a broken or hostile feed cannot stall the app.
  for (const chunk of String(xml).split('<item').slice(1, 400)) {
    const end = chunk.indexOf('</item>'); if (end < 0) continue; const item = '<item' + chunk.slice(0, Math.min(end, 200000));
    const get = (tag) => { const x = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(item); return x ? text(x[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).trim() : ''; };
    const title = get('title').slice(0, 300).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)), link = get('link'), kind = (KINDS.find(([, re]) => re.test(title)) || [])[0];
    if (!kind || !linkAllowed(link)) continue;
    if (kind === 'Laptop' && /backpack|\bbag\b|sleeve|\bstand\b|charger|cooling pad|\bcase\b/i.test(title)) continue;
    const price = salePrice(title);
    out.push({ title, link, kind, price, source, date: new Date(get('pubDate')).getTime() || 0 });
  }
  return out;
}
const need = (name) => name.toLowerCase().replace(/geforce|radeon|intel|amd|core|ryzen|\bkit\b|memory|\(.*?\)/g, ' ').split(/[^a-z0-9]+/).filter((w) => /\d/.test(w) || ['xt', 'ti', 'plus', 'super', 'xtx', 'gre'].includes(w));
// True only for the part itself: "RTX 5070" must not match "RTX 5070 Ti", nor a PC that contains one.
function samePart(title, name) {
  const t = title.toLowerCase().replace(/(\d)(ti|xt)\b/g, '$1 $2').split(/[^a-z0-9]+/), n = need(name.replace(/(\d+)\s*gb/ig, '$1gb'));
  if (/laptop|gaming (pc|desktop)|prebuilt|combo|water ?block|backplate/i.test(title)) return false;
  const joined = title.toLowerCase().replace(/(\d+)\s*gb/g, '$1gb').replace(/(\d)(ti|xt)\b/g, '$1 $2').split(/[^a-z0-9]+/);
  if (!n.length || !n.every((w) => joined.includes(w))) return false;
  return ['ti', 'super', 'xt', 'xtx', 'gre'].every((w) => n.includes(w) || !t.includes(w));
}
function shopLinks(name) {
  const q = encodeURIComponent(name);
  return [['Newegg', `https://www.newegg.com/p/pl?d=${q}`], ['Best Buy', `https://www.bestbuy.com/site/searchpage.jsp?st=${q}`], ['Amazon', `https://www.amazon.com/s?k=${q}`], ['PCPartPicker', `https://pcpartpicker.com/search/?q=${q}`], ['Compare all', `https://rigwingman.com/parts.html?q=${q}`]].map(([store, url]) => ({ store, url }));
}
module.exports = { salePrice, parseReq, gameFromSteam, parseFeed, samePart, shopLinks };
