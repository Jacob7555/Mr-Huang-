import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {buildZipArchive, crc32} from './zipBuilder.ts';

test('crc32 matches standard IEEE 802.3 checksum for "123456789"', () => {
  assert.equal(crc32(Buffer.from('123456789', 'utf8')), 0xcbf43926);
});

test('buildZipArchive emits valid local headers, central directory, and EOCD', () => {
  const repeatedText = 'Hello Xianchong English 4A! '.repeat(25);
  const archive = buildZipArchive([
    {name: 'README.md', data: Buffer.from(repeatedText, 'utf8')},
    {name: 'src/中文测试.txt', data: Buffer.from('仙涌小学四年级', 'utf8')},
  ]);

  // Local file header signature PK\x03\x04
  assert.equal(archive.readUInt32LE(0), 0x04034b50);
  // EOCD signature PK\x05\x06 at tail
  assert.equal(archive.readUInt32LE(archive.length - 22), 0x06054b50);
  // Entry count = 2
  assert.equal(archive.readUInt16LE(archive.length - 12), 2);

  // Verify first entry decompresses back to exact text
  const method = archive.readUInt16LE(8);
  const compSize = archive.readUInt32LE(18);
  const nameLen = archive.readUInt16LE(26);
  const payload = archive.subarray(30 + nameLen, 30 + nameLen + compSize);
  const decoded =
    method === 8 ? zlib.inflateRawSync(payload).toString('utf8') : payload.toString('utf8');
  assert.equal(decoded, repeatedText);
});
