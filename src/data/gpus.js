// fps = [1080p, 1440p, 4K] average at ultra settings.
// Rows without est come from the Tom's Hardware 2026 GPU hierarchy (two evident outliers there, RX 7600 XT and RX 6600, are smoothed).
// Rows in the `older` table are approximate positions on the same scale.
const tested = `
rtx 5090|203.8|167.3|110.8|32
rtx 4090|183.6|143.4|89.1|24
rtx 5080|166.9|128.3|77.4|16
rx 7900 xtx|161.5|122.3|70.6|24
rtx 4080 super|158.9|118.6|69.4|16
rtx 4080|157.3|117.5|67.5|16
rtx 5070 ti|155.4|116.8|68.6|16
rx 9070 xt|156.6|116.5|65.8|16
rx 7900 xt|145.4|108|59.8|20
rtx 4070 ti super|141.2|104|58.5|16
rx 9070|140.9|104|57.7|16
rtx 3090 ti|131.7|99.9|59.3|24
rtx 4070 ti|135.1|97.9|53.9|12
rtx 5070|132.6|96.4|54.3|12
rtx 3090|122.9|91.5|53.1|24
rtx 4070 super|126.7|91.2|49.2|12
rx 6950 xt|123.3|89.5|48.3|16
rtx 3080 ti|119.6|89.1|51|12
rx 9070 gre|120.6|86.6|46.3|12
rx 7800 xt|118.4|84.7|45.1|16
rx 6900 xt|117.1|83.9|44.9|16
rtx 3080|111.6|82|43.9|10
rx 6800 xt|111.8|79.6|42.2|16
rtx 4070|111.5|77.8|41.3|12
rtx 5060 ti 16gb|105.2|73.4|40.2|16
rtx 5060 ti|100.4|68.6|28.1|8
rx 7700 xt|102.9|72.7|38|12
rx 9060 xt 16gb|98.3|67.3|35.2|16
rx 9060 xt|93.2|62.5|29.7|8
rtx 3070 ti|94.6|66.9|26|8
rtx 4060 ti 16gb|89.3|60.5|31.3|16
rtx 4060 ti|88|58.9|23.9|8
rtx 3070|87.2|58.2|26.2|8
rtx 5060|88.5|59.8|21.8|8
rx 7600 xt|74|50.2|25.5|16
rx 6750 xt|83.2|57.6|29.6|12
rx 6700 xt|79.2|54.3|28|12
rtx 3060 ti|74.2|51|19.4|8
arc b580|71.5|50.7|27.6|12
rtx 4060|71.5|47.6|17.4|8
rx 7600|69.9|45.4|18.4|8
rtx 5050|69.3|45.2|17|8
rx 6650 xt|64.3|41|19|8
arc b570|63.5|44.3|19.6|10
rx 6600 xt|62.7|40.7|17.3|8
rtx 3060|61.5|41.9|22.2|12
rx 6600|51.9|33|14.5|8
rtx 3050|44.6|29.8|12.6|8`;
const older = `
rx 6800|97|69|37|16
rx 7700|92|65|34|16
rx 7650 gre|72|47|19|8
rtx 2080 ti|84|59|31|11
rtx 2080 super|72|50|25|8
rtx 2080|68|47|23|8
rtx 2070 super|64|44|21|8
rtx 2070|57|39|18|8
rtx 2060 super|54|37|17|8
rtx 2060|46|30|11|6
gtx 1660 ti|39|26|10|6
gtx 1660 super|38|25|10|6
gtx 1660|34|22|9|6
gtx 1650 super|31|19|7|4
gtx 1650|23|14|5|4
gtx 1630|13|8|3|4
gtx 1080 ti|62|44|23|11
gtx 1080|47|32|16|8
gtx 1070 ti|44|30|14|8
gtx 1070|39|26|12|8
gtx 1060|28|18|8|6
gtx 1050 ti|17|10|4|4
gtx 1050|14|8|3|2
gt 1030|8|4|2|2
titan xp|64|45|24|12
gtx 980 ti|37|25|12|6
gtx 980|30|20|9|4
gtx 970|26|17|7|4
gtx 960|16|10|4|2
gtx 950|13|8|3|2
gtx 780 ti|25|16|7|3
gtx 780|21|13|6|3
gtx 770|17|10|4|2
gtx 760|14|8|3|2
gtx 750 ti|9|5|2|2
gtx 750|8|4|2|1
gtx 680|16|10|4|2
gtx 670|14|9|4|2
gtx 660|10|6|2|2
gtx 650|5|3|1|1
gtx 560|5|3|1|1
gtx 460|4|2|1|1
gt 730|3|2|1|2
gt 710|2|1|1|2
rx 5700 xt|57|40|19|8
rx 5700|51|35|17|8
rx 5600 xt|46|31|13|6
rx 5500 xt|28|18|7|8
rx 6500 xt|24|13|4|4
rx 6400|17|9|3|4
radeon vii|56|40|21|16
rx vega 64|43|30|14|8
rx vega 56|38|26|12|8
rx 590|30|20|9|8
rx 580|27|18|8|8
rx 570|23|15|6|4
rx 560|12|7|3|4
rx 550|7|4|2|2
rx 480|26|17|7|8
rx 470|22|14|6|4
rx 460|10|6|2|2
r9 390|27|18|8|8
r9 380|18|11|4|4
r9 290|25|17|7|4
r9 280|16|10|4|3
r9 270|12|7|3|2
r7 370|11|7|2|2
r7 260x|8|5|2|2
hd 7970|16|10|4|3
hd 7870|12|7|3|2
hd 7850|10|6|2|2
hd 7770|6|3|1|1
arc a770|55|39|21|16
arc a750|51|35|17|8
arc a580|45|31|15|8
arc a380|18|11|5|6
arc a310|11|7|3|4`;
const integrated = `
radeon 890m|19|12|5|0
radeon 780m|16|10|4|0
radeon 760m|13|8|3|0
radeon 680m|13|8|3|0
radeon 660m|8|5|2|0
vega 11|7|4|2|0
vega 8|6|4|1|0
vega 7|6|4|1|0
arc 140v|18|11|5|0
arc 140t|18|11|5|0
iris xe|7|4|2|0
uhd 770|4|2|1|0
uhd 730|3|2|1|0
uhd 750|4|2|1|0
uhd 630|2.5|1.5|0.7|0
uhd|2.5|1.5|0.7|0
hd 630|2.3|1.4|0.6|0
hd 530|2|1.2|0.5|0
hd 4600|1.5|1|0.4|0
hd 4000|1|0.6|0.3|0
hd 3000|0.6|0.4|0.2|0`;
const GPUS = {};
const add = (text, extra) => text.trim().split('\n').forEach((l) => {
  const [key, a, b, c, v] = l.split('|');
  GPUS[key] = { key, fps: [+a, +b, +c], vram: +v, ...extra };
});
add(tested, {}); add(older, { est: true }); add(integrated, { est: true, integrated: true });
// A bare "AMD Radeon(TM) Graphics" is the small display chip inside Ryzen processors.
GPUS['radeon graphics'] = { key: 'radeon graphics', fps: [3, 2, 1], vram: 0, est: true, integrated: true };

const PRICE_DATE = 'October 2026';
// Cards worth recommending now. usd = median street price reported by Tom's Hardware, October 2026.
const GPU_SHOP = [
  { key: 'arc b570', name: 'Intel Arc B570', usd: 289, psu: 500 },
  { key: 'rtx 5050', name: 'GeForce RTX 5050', usd: 309, psu: 550 },
  { key: 'rtx 5060', name: 'GeForce RTX 5060', usd: 369, psu: 550 },
  { key: 'rx 9060 xt 16gb', name: 'Radeon RX 9060 XT 16GB', usd: 464, psu: 550 },
  { key: 'rx 9070', name: 'Radeon RX 9070', usd: 634, psu: 650 },
  { key: 'rtx 5070', name: 'GeForce RTX 5070', usd: 659, psu: 650 },
  { key: 'rx 9070 xt', name: 'Radeon RX 9070 XT', usd: 759, psu: 750 },
  { key: 'rtx 5070 ti', name: 'GeForce RTX 5070 Ti', usd: 1099, psu: 750 },
  { key: 'rtx 5090', name: 'GeForce RTX 5090', usd: 4299, psu: 1000 },
];
module.exports = { GPUS, GPU_SHOP, PRICE_DATE };
