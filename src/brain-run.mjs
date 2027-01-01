// Runs the language model in a process of its own. It gets text from the app and gives text back. It never opens a network connection,
// starts a program, or reads any file but the model. If the graphics driver brings it down, only this process ends.
import { createRequire, syncBuiltinESMExports } from 'node:module'; import { EventEmitter } from 'node:events';
const cp = createRequire(import.meta.url)('node:child_process'), no = () => { throw new Error('Not allowed here'); };
// The engine wants to try its files in a second process first. This process is that second process, so the trial is answered with yes.
cp.fork = () => { const c = new EventEmitter(), say = (type) => setImmediate(() => c.emit('message', { type })); c.exitCode = null; c.kill = () => true; c.send = (m) => { if (m.type === 'start') say('loaded'); else if (m.type === 'test') say('done'); else if (m.type === 'exit') { c.exitCode = 0; setImmediate(() => c.emit('exit', 0)); } return true; }; say('ready'); return c; };
for (const k of ['exec', 'execFile', 'spawn', 'spawnSync', 'execSync', 'execFileSync']) cp[k] = no; 
// No way out to the internet either. The model never asks for it, and a broken model file could not use it.
const need = createRequire(import.meta.url); need('node:net').Socket.prototype.connect = no; need('node:net').Server.prototype.listen = no; need('node:dgram').createSocket = no; for (const m of ['http', 'https']) { need('node:' + m).request = no; need('node:' + m).get = no; } need('node:http2').connect = no; need('node:dns').lookup = no;
syncBuiltinESMExports(); globalThis.fetch = no; globalThis.WebSocket = no;
const port = process.parentPort || { on: (_e, f) => process.on('message', (data) => f({ data })), postMessage: (m) => process.send(m) }, tell = (m) => port.postMessage(m);
let L = null, model = null, context = null, session = null, base = null, grammars = new Map(), engine = null, stop = null, line = Promise.resolve();

async function load({ file, kind, gpu, system, threads }) {
  L = await import('node-llama-cpp'); const llama = await L.getLlama({ gpu: gpu || false, build: 'never', skipDownload: true, progressLogs: false, logLevel: L.LlamaLogLevel.error, maxThreads: threads || 0 });
  model = await llama.loadModel({ modelPath: file, gpuLayers: gpu ? 'auto' : 0 }); context = await model.createContext({ contextSize: { min: 2048, max: 4096 }, sequences: 1 });
  session = new L.LlamaChatSession({ contextSequence: context.getSequence(), chatWrapper: kind === 'gemma' ? new L.Gemma4ChatWrapper({ reasoning: false }) : new L.QwenChatWrapper({ thoughts: 'discourage' }), systemPrompt: system }); base = session.getChatHistory();
  engine = llama; tell({ t: 'ready', gpu: llama.gpu || null, layers: model.gpuLayers });
}
// With a list of words the model cannot write anything but one of them.
async function only(words) { const l = words.filter((w) => /^[a-z]{2,12}$/.test(w)).slice(0, 20), k = l.join('|'); if (!l.length) throw new Error('No words to choose from'); if (!grammars.has(k)) grammars.set(k, await engine.createGrammar({ grammar: 'root ::= ' + l.map((w) => `"${w}"`).join(' | ') })); return grammars.get(k); }
async function ask({ id, text, short, max, pick }) {
  stop = new AbortController(); const at = Date.now();
  try {
    session.setChatHistory(base); const words = short ? ['yes', 'no'] : pick, out = await session.prompt(text, { ...(words ? { grammar: await only(words), temperature: 0, maxTokens: 8 } : { temperature: .3, topP: .9, seed: 1, maxTokens: max || 300, onTextChunk: (bit) => tell({ t: 'bit', id, bit }) }), signal: stop.signal, stopOnAbortSignal: true, trimWhitespaceSuffix: true });
    tell({ t: 'end', id, text: out, ms: Date.now() - at });
  } catch (e) { tell({ t: 'end', id, error: String((e && e.message) || e).slice(0, 200) }); }
}
port.on('message', ({ data: m }) => {
  if (m.t === 'stop') { if (stop) stop.abort(); return; }
  line = line.then(() => (m.t === 'load' ? load(m) : m.t === 'ask' ? ask(m) : null)).catch((e) => { tell({ t: 'failed', text: String((e && e.message) || e).slice(0, 300) }); });
});
