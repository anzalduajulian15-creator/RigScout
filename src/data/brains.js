// The language models Ask Wingman can use, best first. A PC gets the first one it has enough memory for.
// The address names one exact version, and the fingerprint is the one its maker published. Change both together.
const HF = 'https://huggingface.co/google';
module.exports = [
  { id: 'gemma4-e4b', name: 'Gemma 4 E4B', maker: 'Google', licence: 'Apache 2.0', kind: 'gemma', needGB: 15, bytes: 5154941280, file: 'gemma-4-E4B_q4_0-it.gguf', sha256: '676c35070db6dbe52f93e9c864ee0fba4eddea94b9c875d9cb10daff453fbaee', url: `${HF}/gemma-4-E4B-it-qat-q4_0-gguf/resolve/4b4a2c1d584be7264f87aac328a1bc739ce81b6c/gemma-4-E4B_q4_0-it.gguf` },
  { id: 'gemma4-e2b', name: 'Gemma 4 E2B', maker: 'Google', licence: 'Apache 2.0', kind: 'gemma', needGB: 7, bytes: 3349516256, file: 'gemma-4-E2B_q4_0-it.gguf', sha256: 'fa401b55b07ee70a54c6dae3903c783a6e65064312529ea57175cb5f8dec6634', url: `${HF}/gemma-4-E2B-it-qat-q4_0-gguf/resolve/675cff42a74c774d6cb76f76d8eacb49b48c9b93/gemma-4-E2B_q4_0-it.gguf` },
];
