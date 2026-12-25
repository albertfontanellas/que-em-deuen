// Dibuixa la icona (un document amb una marca de comprovació) sense dependències.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const seg = (px, py, [ax, ay, bx, by]) => {
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
};
const tros = (tipus, dades) => {
  const b = Buffer.concat([Buffer.from(tipus), dades]);
  const l = Buffer.alloc(4), c = Buffer.alloc(4);
  l.writeUInt32BE(dades.length); c.writeUInt32BE(crc32(b));
  return Buffer.concat([l, b, c]);
};
for (const n of [180, 192, 512]) {
  const files = [];
  for (let y = 0; y < n; y++) {
    const f = Buffer.alloc(1 + n * 3);
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n, v = (y + 0.5) / n;
      const cob = (d, r) => Math.max(0, Math.min(1, (r - d) * n + 0.5));
      const linies = Math.max(cob(seg(u, v, [0.28, 0.3, 0.72, 0.3]), 0.03), cob(seg(u, v, [0.28, 0.43, 0.56, 0.43]), 0.03));
      const marca = Math.max(cob(seg(u, v, [0.3, 0.63, 0.43, 0.75]), 0.045), cob(seg(u, v, [0.43, 0.75, 0.71, 0.53]), 0.045));
      let c = [22, 78, 62];
      c = c.map((k, i) => k + ([150, 190, 175][i] - k) * linies);
      c = c.map((k, i) => k + ([255, 255, 255][i] - k) * marca);
      c.forEach((k, i) => (f[1 + x * 3 + i] = Math.round(k)));
    }
    files.push(f);
  }
  const cap = Buffer.alloc(13);
  cap.writeUInt32BE(n, 0); cap.writeUInt32BE(n, 4); cap[8] = 8; cap[9] = 2;
  writeFileSync(new URL(`../public/icona-${n}.png`, import.meta.url), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), tros('IHDR', cap), tros('IDAT', deflateSync(Buffer.concat(files))), tros('IEND', Buffer.alloc(0)),
  ]));
}
