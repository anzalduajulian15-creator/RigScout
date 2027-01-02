// Built-in requirements, used until the app has fetched the current ones from Steam.
// name | steam id | min gpu | rec gpu | min cpu | rec cpu | min ram | rec ram | GB | fps the recommended spec aims for
module.exports = `
Fortnite||hd 4000|gtx 960|i3-3225|i5-7300|8|16|40|60
Call of Duty: Warzone|1962663|gtx 1060|rtx 3060|i5-6600|i7-6700k|8|12|110|100
Valorant||hd 4000|gtx 1050 ti|i3-4150|i5-9400|4|8|40|144
Minecraft (Java)||hd 4000|gtx 750 ti|i3-3210|i5-4690|4|8|4|60
League of Legends||hd 4600|gtx 560|i3-3225|i5-3300|4|8|16|60
Roblox||hd 4000|gt 1030|i3-3225|i5-6500|4|8|5|60
Counter-Strike 2|730|uhd 630|gtx 1660|i5-3450|i5-9600|8|16|85|120
Apex Legends|1172470|gtx 960|gtx 970|i3-6300|i5-3570|6|8|75|60
Marvel Rivals|2767030|gtx 1060|rtx 2060 super|i5-6600|i5-10400|16|16|70|60
Overwatch|2357570|gtx 660|gtx 1060|i3-3225|i7-4770|6|8|50|60
Rainbow Six Siege|359550|gtx 960|rtx 2060|i3-8100|i5-8400|8|8|65|60
PUBG: Battlegrounds|578080|gtx 960|gtx 1060|i5-4430|i5-6600|8|16|40|60
Dota 2|570|gt 730|gtx 750 ti|i3-3225|i5-4460|4|8|60|60
Rust|252490|gtx 1050|rtx 3060|i7-3770|i7-4790|12|16|40|60
Helldivers 2|553850|gtx 1050 ti|rtx 2060|i7-4790|i7-9700|8|16|150|60
Palworld|1623730|gtx 1050|rtx 2070|i5-3570|i9-9900|16|32|40|60
Grand Theft Auto V Legacy|271590|uhd 630|gtx 660|i3-3225|i5-3470|4|8|120|60
Grand Theft Auto V Enhanced|3240220|gtx 1630|rtx 3060|i7-4770|i5-9600|8|16|105|60
Red Dead Redemption 2|1174180|gtx 770|gtx 1060|i5-2500|i7-4770|8|12|150|30
Elden Ring|1245620|gtx 1060|gtx 1070|i5-8400|i7-8700|12|16|60|60
Cyberpunk 2077|1091500|gtx 1060|rtx 2060 super|i7-6700|i7-12700|12|16|70|60
Baldur's Gate 3|1086940|gtx 970|rtx 2060 super|i5-4690|i7-8700|8|16|150|60
The Witcher 3: Wild Hunt|292030|gtx 660|gtx 1070|i5-2500|i5-7400|6|8|50|60
Hogwarts Legacy|990080|gtx 960|gtx 1080 ti|i5-6600|i7-8700|16|16|85|60
Starfield|1716740|gtx 1070 ti|rtx 2080|i7-6800|i5-10600|16|16|139|60
Black Myth: Wukong|2358720|gtx 1060|rtx 2060|i5-8400|i7-9700|16|16|130|60
Monster Hunter Wilds|2246340|gtx 1660|rtx 2060 super|i5-10400|i5-10400|16|16|75|60
Clair Obscur: Expedition 33|1903340|gtx 1060|rtx 3060 ti|i7-8700|i7-12700|8|16|55|60
Kingdom Come: Deliverance II|1771300|gtx 1060|rtx 4070|i5-8400|i7-13700|16|24|100|60
Battlefield 6|2807960|rtx 2060|rtx 3060 ti|i5-8400|i7-10700|16|16|80|60
DOOM: The Dark Ages|3017860|rtx 2060 super|rtx 3080|ryzen 7 3700x|i7-12700|16|32|100|60
S.T.A.L.K.E.R. 2|1643320|gtx 1060|rtx 3070 ti|i7-7700|i7-11700|16|32|160|60
Alan Wake 2||rtx 2060|rtx 3060|i5-7600|ryzen 7 3700x|16|16|90|30
Forza Horizon 5|1551360|gtx 970|gtx 1070|i5-4460|i5-8400|8|16|110|60
Stardew Valley|413150|hd 3000|hd 4000|i3-3225|i3-3225|2|4|1|60
Terraria|105600|hd 3000|hd 4000|i3-3225|i3-3225|3|4|1|60
`.trim().split('\n').map((l) => {
  const [name, appid, minGpu, recGpu, minCpu, recCpu, minRam, recRam, gb, fps] = l.split('|');
  return { name, appid: appid || null, minGpu, recGpu, minCpu, recCpu, minRam: +minRam, recRam: +recRam, gb: +gb, target: +fps };
});
