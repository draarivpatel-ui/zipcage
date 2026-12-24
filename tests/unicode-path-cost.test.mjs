import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as esm from '../src/index.mjs';
import { crc32 } from './helpers.mjs';

const cjs = createRequire(import.meta.url)('../cjs/index.cjs');

// 7000 Unicode path fields next to a 60000 byte name used to hash the name
// 14000 times, which is 840 MB of CRC-32 work for a 240 KB archive.
for (const [kind, api] of [['esm', esm], ['cjs', cjs]]) {
  test('repeated Unicode path fields do not hash the name again (' + kind + ')', () => {
    const nameBytes = Buffer.alloc(60000, 'a');
    const field = Buffer.alloc(9);
    field.writeUInt16LE(0x7075, 0);
    field.writeUInt16LE(5, 2);
    field[4] = 1;
    field.writeUInt32LE(crc32(nameBytes), 5);
    const extra = Buffer.concat(Array(7000).fill(field));
    const archive = api.createZipBuffer(
      [{ nameBytes, data: 'x', centralExtra: extra, localExtra: extra }],
      { validate: false }
    );
    const start = process.cpuUsage();
    const report = api.inspectZipBuffer(archive);
    const used = process.cpuUsage(start);
    assert.equal(report.safe, false);
    assert.ok((used.user + used.system) / 1e6 < 1.5, 'inspection took too long');
  });
}
