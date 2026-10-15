import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { imageHeaderSize, assertImageSize, stripeRegions } from "../lib/image-limits.ts";

test("reads real PNG and JPEG dimensions before decoding, including EXIF-rotated files", () => {
  assert.deepEqual(imageHeaderSize(readFileSync(new URL("../evaluation/fixtures/astronaut.png", import.meta.url)), "image/png"), [512, 512]);
  assert.deepEqual(imageHeaderSize(readFileSync(new URL("../evaluation/fixtures/coffee.jpg", import.meta.url)), "image/jpeg"), [600, 400]);
  // Header uses encoded dimensions; browsers apply EXIF on decode. Pixel/side limits hold in either orientation.
  assert.deepEqual(imageHeaderSize(readFileSync(new URL("fixtures/orientation-6.jpg", import.meta.url)), "image/jpeg"), [40, 20]);
});
test("supports lossy, lossless and extended WEBP headers", () => {
  for (const name of ["lossy", "lossless", "extended"]) {
    assert.deepEqual(imageHeaderSize(readFileSync(new URL(`fixtures/${name}.webp`, import.meta.url)), "image/webp"), [7, 5]);
  }
});
test("rejects malformed/oversized images before browser decoding", () => {
  const png = readFileSync(new URL("../evaluation/fixtures/astronaut.png", import.meta.url));
  const bomb = Buffer.from(png);
  bomb.writeUInt32BE(100_000, 16);
  assert.throws(() => imageHeaderSize(bomb, "image/png"), /12 megapiksel/);
  for (const input of [Buffer.alloc(0), png.subarray(0, 20), Buffer.from([255, 216, 255, 192, 0, 1])]) {
    assert.throws(() => imageHeaderSize(input, "image/jpeg"));
  }
  assert.throws(() => assertImageSize(9000, 1));
  assert.throws(() => assertImageSize(4000, 4000));
  assert.doesNotThrow(() => assertImageSize(4000, 3000));
});
test("stripe plan covers each row exactly once and bounds intermediate RGBA allocation", () => {
  const stripes = stripeRegions(4000, 3000);
  assert.equal(stripes.reduce((sum, stripe) => sum + stripe.height, 0), 3000);
  assert.equal(stripes[0].y, 0);
  for (let i = 0; i < stripes.length; i++) {
    assert.ok(stripes[i].height <= 128);
    if (i) assert.equal(stripes[i].y, stripes[i - 1].y + stripes[i - 1].height);
    assert.ok(4000 * stripes[i].height * 4 * 2 <= 4_096_000);
  }
  assert.throws(() => stripeRegions(10, 10, 0));
});
