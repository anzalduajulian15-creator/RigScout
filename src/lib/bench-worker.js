// Fixed mix of whole-number, decimal and memory work, repeated until time runs out.
const { parentPort, workerData } = require('worker_threads');
const mem = new Uint32Array(1 << 18); let x = 123456789, f = 0, rounds = 0;
const end = Date.now() + workerData.ms;
while (Date.now() < end) {
  for (let i = 0; i < 200000; i++) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5; const k = (x >>> 0) & 0x3ffff;
    mem[k] = (mem[k] + Math.imul(x, 2654435761)) >>> 0; f += Math.sqrt((mem[(k * 7) & 0x3ffff] & 1023) + 1); if (f > 1e9) f = 0;
  }
  rounds++;
}
parentPort.postMessage({ rounds, keep: f });
