// Parts on the market. usd = lowest US price seen by the source, null = no longer sold new, so look for it used.
// Graphics cards: Tom's Hardware price list, 21 December 2026. Processors: Tom's Hardware, 2 October 2026, with the chips marked * from
// computingforgeeks.com, 9 December 2026. Memory and storage: computingforgeeks.com, Newegg and Lowpi, December 2026.
const GPU = `rtx 5090|GeForce RTX 5090|6999|1000
rtx 5080|GeForce RTX 5080|1999|850
rtx 5070 ti|GeForce RTX 5070 Ti|1399|750
rtx 5070|GeForce RTX 5070|919|650
rtx 5060 ti 16gb|GeForce RTX 5060 Ti 16GB|829|600
rtx 5060 ti|GeForce RTX 5060 Ti 8GB|529|600
rtx 5060|GeForce RTX 5060|461|550
rtx 5050|GeForce RTX 5050|419|550
rtx 4090|GeForce RTX 4090||850
rtx 4080 super|GeForce RTX 4080 Super||750
rtx 4080|GeForce RTX 4080||750
rtx 4070 ti super|GeForce RTX 4070 Ti Super||700
rtx 4070 ti|GeForce RTX 4070 Ti||700
rtx 4070 super|GeForce RTX 4070 Super||650
rtx 4070|GeForce RTX 4070||650
rtx 4060 ti|GeForce RTX 4060 Ti||550
rtx 4060|GeForce RTX 4060|599|550
rtx 3090|GeForce RTX 3090||850
rtx 3080|GeForce RTX 3080||750
rtx 3070 ti|GeForce RTX 3070 Ti||750
rtx 3070|GeForce RTX 3070||650
rtx 3060 ti|GeForce RTX 3060 Ti||600
rtx 3060|GeForce RTX 3060||550
rx 9070 xt|Radeon RX 9070 XT|999|750
rx 9070|Radeon RX 9070|869|650
rx 9060 xt 16gb|Radeon RX 9060 XT 16GB|739|550
rx 9060 xt|Radeon RX 9060 XT 8GB|679|550
rx 7900 xtx|Radeon RX 7900 XTX||850
rx 7900 xt|Radeon RX 7900 XT||750
rx 7900 gre|Radeon RX 7900 GRE||700
rx 7800 xt|Radeon RX 7800 XT||700
rx 7700 xt|Radeon RX 7700 XT||700
rx 7600 xt|Radeon RX 7600 XT||600
rx 7600|Radeon RX 7600|429|550
rx 6900 xt|Radeon RX 6900 XT||850
rx 6800 xt|Radeon RX 6800 XT||750
rx 6800|Radeon RX 6800||650
rx 6700 xt|Radeon RX 6700 XT||650
rx 6600 xt|Radeon RX 6600 XT||500
rx 6600|Radeon RX 6600||450
arc b580|Intel Arc B580|729|600
arc b570|Intel Arc B570||500
arc a770|Intel Arc A770||650
arc a750|Intel Arc A750|402|650`;
const CPU = `AM4|Ryzen 5 5500|85
AM4|Ryzen 5 5600|157
AM4|Ryzen 5 5600X|
AM4|Ryzen 7 5700X|194
AM4|Ryzen 7 5800X|263
AM4|Ryzen 9 5900X|
AM4|Ryzen 9 5950X|398
AM4|Ryzen 7 5700X3D|
AM4|Ryzen 7 5800X3D|
AM5|Ryzen 5 7500F|
AM5|Ryzen 5 7600X|172
AM5|Ryzen 5 9600X|173
AM5|Ryzen 7 7700X|217
AM5|Ryzen 7 9700X|269
AM5|Ryzen 9 7900X|315
AM5|Ryzen 9 9900X|332
AM5|Ryzen 7 7800X3D|389
AM5|Ryzen 7 9800X3D|410
AM5|Ryzen 9 9950X|500
AM5|Ryzen 9 9900X3D|504
AM5|Ryzen 9 7950X3D|569
AM5|Ryzen 9 9950X3D|657
LGA1700|Core i3-14100|142
LGA1700|Core i5-12400|
LGA1700|Core i5-13400|234
LGA1700|Core i5-14400|209
LGA1700|Core i5-14600K|239
LGA1700|Core i5-13600K|339
LGA1700|Core i7-12700K|
LGA1700|Core i7-14700K|379
LGA1700|Core i7-13700K|449
LGA1700|Core i9-14900K|469
LGA1700|Core i9-13900K|627
LGA1851|Core Ultra 5 225|158
LGA1851|Core Ultra 5 245K|179
LGA1851|Core Ultra 5 250K Plus|210
LGA1851|Core Ultra 7 270K Plus|290
LGA1851|Core Ultra 7 265K|340
LGA1851|Core Ultra 9 285K|495
LGA1200|Core i5-10400|
LGA1200|Core i5-11400|
LGA1200|Core i7-10700K|
LGA1200|Core i9-10900K|
LGA1200|Core i7-11700K|
LGA1200|Core i9-11900K|`;
const RAM = { DDR5: [[16, 240], [32, 445], [64, 875]], DDR4: [[16, 95], [32, null], [64, 383]] };
const SSD = [['1TB NVMe SSD', 1000, 185, 'm2'], ['2TB NVMe SSD', 2000, 306, 'm2'], ['4TB NVMe SSD', 4000, 674, 'm2'], ['1TB 2.5-inch SATA SSD', 1000, null, 'sata'], ['2TB 2.5-inch SATA SSD', 2000, null, 'sata'], ['4TB 2.5-inch SATA SSD', 4000, null, 'sata']];
const rows = (t, f) => t.split('\n').map((l) => f(l.split('|')));
module.exports = { WHEN: 'October to December 2026', GPU: rows(GPU, ([key, name, usd, psu]) => ({ key, name, usd: +usd || null, psu: +psu })), CPU: rows(CPU, ([socket, name, usd]) => ({ socket, name, usd: +usd || null })), RAM, SSD };
