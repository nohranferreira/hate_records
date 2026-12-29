// Gera dois áudios de teste (WAV, 4 s, 44,1 kHz, mono): original = 220 Hz, mixado = 440 Hz.
// Uso: node tests/fixtures/make_tones.js   (também é chamado pelo player.spec.js)
const fs = require('fs');
const path = require('path');

const TAXA = 44100;
const SEGUNDOS = 4;

function wav(frequencia) {
  const n = TAXA * SEGUNDOS;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(TAXA, 24); buf.writeUInt32LE(TAXA * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * frequencia * i) / TAXA) * 0.3 * 32767), 44 + i * 2);
  return buf;
}

function gerar(dir = path.join(__dirname, 'audio')) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'original.wav'), wav(220));
  fs.writeFileSync(path.join(dir, 'mixado.wav'), wav(440));
  return { dir, segundos: SEGUNDOS };
}

if (require.main === module) console.log('áudios de teste gerados em', gerar().dir);
module.exports = { gerar, SEGUNDOS };
