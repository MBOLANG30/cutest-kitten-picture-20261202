import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;

function jpegDimensions(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new Error("asset is not a JPEG (bad magic bytes)");
  }
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      throw new Error("malformed JPEG marker stream");
    }
    let marker = bytes[offset + 1];
    while (marker === 0xff) {
      offset += 1;
      marker = bytes[offset + 1];
    }
    if (marker === 0xda) {
      throw new Error("JPEG dimensions not found before scan data");
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      offset += 2;
      continue;
    }
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2 || offset + 2 + length > bytes.length) {
      throw new Error("malformed JPEG segment length");
    }
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
      return { width, height };
    }
    offset += 2 + length;
  }
  throw new Error("JPEG dimensions not found");
}

const here = dirname(fileURLToPath(import.meta.url));
const asset = readFileSync(join(here, "kitten.jpg"));
if (asset.length > MAX_BYTES) {
  throw new Error(`kitten.jpg is ${asset.length} bytes, over the 1048576 byte cap`);
}
if (asset[asset.length - 2] !== 0xff || asset[asset.length - 1] !== 0xd9) {
  throw new Error("asset is not a whole JPEG (missing end-of-image marker)");
}
const { width, height } = jpegDimensions(asset);
if (width > MAX_SIDE || height > MAX_SIDE) {
  throw new Error(`kitten.jpg is ${width}x${height}, over the 1024x1024 cap`);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), asset);
console.log(`wrote entry.png (${asset.length} bytes, ${width}x${height})`);
