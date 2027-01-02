// Parts for the PC builder. The sizes of cases and coolers were read from their makers' own pages on 1 January 2027.
// Cases: name | boards | longest graphics card mm | tallest cooler mm | biggest radiator mm | longest power supply mm | power supply kind | note
const CASES = `NZXT H5 Flow (2024)|ATX,mATX,ITX|410|170|360|200|ATX|front360:350
NZXT H6 Flow|ATX,mATX,ITX|365|163|360|200|ATX|
NZXT H7 Flow (2024)|ATX,mATX,ITX|410|185|360|200|ATX|
Fractal North|ATX,mATX,ITX|355|170|360||ATX|front360:300
Fractal Meshify 2 Compact|ATX,mATX,ITX|341|169|360|200|ATX|front360:305
Fractal Meshify 2|ATX,mATX,ITX|470|185|420|250|ATX|
Fractal Terra (very small)|ITX|322|77|120||SFX|
Lian Li Lancool 216|ATX,mATX,ITX|392|180|360|220|ATX|
Lian Li O11 Dynamic EVO|ATX,mATX,ITX|426|167|360|220|ATX|
Lian Li A3-mATX|mATX,ITX|415|165|360||ATX|
Corsair 4000D Airflow|ATX,mATX,ITX|360|170|360|220|ATX|front360:340
Corsair FRAME 4000D|ATX,mATX,ITX|430|170|360|220|ATX|
Corsair 3500X|ATX,mATX,ITX|410|170|360||ATX|`;
// Coolers: name | height mm (radiator size for liquid) | kind | how hot a processor it handles 1-3 | tallest memory under it mm
const COOLERS = `Thermalright Assassin X 120 Refined SE|148|air|1|
Thermalright Assassin Spirit 120|154|air|1|
Thermalright Peerless Assassin 120 SE|155|air|3|
Thermalright Phantom Spirit 120 SE|154|air|3|
Noctua NH-U12S|158|air|2|
Noctua NH-D15|168|air|3|32
Noctua NH-L9a-AM5 (very flat)|37|air|0||AM5
Any 240 mm liquid cooler|240|liquid|2|
Any 280 mm liquid cooler|280|liquid|3|
Any 360 mm liquid cooler|360|liquid|3|`;
// Motherboards come in hundreds of models, but what decides the fit is the socket, the chipset, the size and the memory kind.
// socket | chipset | size | memory | memory slots | M.2 slots, at least | lets you overclock the processor
const BOARDS = `AM5|A620|mATX|DDR5|2|1|
AM5|B650|mATX|DDR5|4|2|y
AM5|B650|ATX|DDR5|4|2|y
AM5|B850|mATX|DDR5|4|2|y
AM5|B850|ATX|DDR5|4|2|y
AM5|B850|ITX|DDR5|2|2|y
AM5|X870|ATX|DDR5|4|3|y
AM5|X870E|ATX|DDR5|4|3|y
AM4|A520|mATX|DDR4|2|1|
AM4|B550|mATX|DDR4|4|2|y
AM4|B550|ATX|DDR4|4|2|y
AM4|B550|ITX|DDR4|2|2|y
AM4|X570|ATX|DDR4|4|2|y
LGA1851|B860|mATX|DDR5|4|2|
LGA1851|B860|ATX|DDR5|4|2|
LGA1851|Z890|ATX|DDR5|4|3|y
LGA1851|Z890|ITX|DDR5|2|2|y
LGA1700|H610|mATX|DDR4|2|1|
LGA1700|B760|mATX|DDR4|4|2|
LGA1700|B760|mATX|DDR5|4|2|
LGA1700|B760|ATX|DDR5|4|2|
LGA1700|Z790|ATX|DDR5|4|3|y
LGA1700|Z790|ITX|DDR5|2|2|y`;
const rows = (t) => t.split('\n').map((l) => l.split('|')), num = (v) => (v ? +v : null), slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
module.exports = {
  CASES: rows(CASES).map(([name, b, gpu, tall, rad, psu, kind, note]) => ({ id: slug(name), name, boards: b.split(','), gpu: +gpu, tall: +tall, rad: +rad, psu: num(psu), kind, front: note ? +note.split(':')[1] : null })),
  COOLERS: rows(COOLERS).map(([name, size, kind, power, ram, only]) => ({ id: slug(name), name, size: +size, kind, power: +power, ram: num(ram), only: only || null })),
  BOARDS: rows(BOARDS).map(([socket, chip, size, ram, slots, m2, oc]) => ({ id: slug(`${socket} ${chip} ${size} ${ram}`), name: `${chip} motherboard, ${size}, ${ram}`, socket, chip, size, ram, slots: +slots, m2: +m2, oc: oc === 'y' })),
  PSUS: [550, 650, 750, 850, 1000, 1200].flatMap((w) => [{ id: `atx-${w}`, name: `${w} W, 80 Plus Gold, normal size (ATX)`, watts: w, kind: 'ATX' }, ...(w >= 650 && w <= 1000 ? [{ id: `sfx-${w}`, name: `${w} W, 80 Plus Gold, small size (SFX)`, watts: w, kind: 'SFX' }] : [])]),
};
