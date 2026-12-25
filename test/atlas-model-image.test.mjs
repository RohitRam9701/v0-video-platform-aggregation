import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../app/api/atlas-model/route.ts", import.meta.url), "utf8");
const match = source.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
assert.ok(match, "Atlas vision test must include an embedded PNG data URL");

const png = Buffer.from(match[1], "base64");
assert.deepEqual(png.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), "PNG signature must be valid");

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

let offset = 8;
const chunks = [];
while (offset < png.length) {
  assert.ok(offset + 12 <= png.length, "PNG chunk must be complete");
  const length = png.readUInt32BE(offset);
  const type = png.subarray(offset + 4, offset + 8);
  const dataStart = offset + 8;
  const dataEnd = dataStart + length;
  assert.ok(dataEnd + 4 <= png.length, "PNG chunk data must be complete");
  const expectedCrc = png.readUInt32BE(dataEnd);
  assert.equal(crc32(png.subarray(offset + 4, dataEnd)), expectedCrc, `CRC must be valid for ${type.toString("ascii")}`);
  chunks.push(type.toString("ascii"));
  offset = dataEnd + 4;
}
assert.deepEqual(chunks, ["IHDR", "IDAT", "IEND"], "PNG must contain the required chunks");
assert.ok(png.readUInt32BE(16) >= 32, "Test image width must be at least 32 pixels");
assert.ok(png.readUInt32BE(20) >= 32, "Test image height must be at least 32 pixels");
assert.ok(source.includes("BLUE_SQUARE_SEEN"), "Vision test must verify the expected image-recognition response");
console.log("Atlas vision test image is a valid PNG with dimensions of at least 32x32 pixels with verified chunk checksums.");
