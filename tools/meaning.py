"""Packs the small meaning model (BAAI/bge-small-en-v1.5, MIT) into src/data/meaning.bin. Needs numpy. Run: python3 tools/meaning.py <folder with model.safetensors and vocab.txt>"""
import json, struct, sys, numpy as np
d = sys.argv[1]; f = open(d + '/model.safetensors', 'rb'); n = struct.unpack('<Q', f.read(8))[0]; head = json.loads(f.read(n)); head.pop('__metadata__', None); base = 8 + n
def get(k):
    v = head[k]; a, b = v['data_offsets']; f.seek(base + a); return np.frombuffer(f.read(b - a), {'F32': np.float32}[v['dtype']]).reshape(v['shape'])
names = [k for k in head if 'position_ids' not in k and 'pooler' not in k]; out = []; meta = {}; at = 0
def put(b):
    global at
    pad = (-len(b)) % 4; out.append(b + b'\0' * pad); p = at; at += len(b) + pad; return p
for k in names:
    a = get(k)
    if k.endswith('position_embeddings.weight'): a = a[:128]
    if a.ndim == 2 and a.shape[0] > 2:  # one scale for each row
        s = np.abs(a).max(1) / 127; s[s == 0] = 1; meta[k] = {'s': list(a.shape), 'q': put(np.clip(np.round(a / s[:, None]), -127, 127).astype(np.int8).tobytes()), 'k': put(s.astype('<f4').tobytes())}
    else: meta[k] = {'s': list(a.shape), 'f': put(a.astype('<f4').tobytes())}
words = open(d + '/vocab.txt', encoding='utf8').read().rstrip('\n'); h = json.dumps({'t': meta, 'v': words.split('\n')}, ensure_ascii=True).encode(); h += b' ' * ((-len(h) - 8) % 4)
open('src/data/meaning.bin', 'wb').write(b'RWM1' + struct.pack('<I', len(h)) + h + b''.join(out)); print(len(meta), 'tensors', round((at + len(h)) / 1e6, 1), 'MB')
