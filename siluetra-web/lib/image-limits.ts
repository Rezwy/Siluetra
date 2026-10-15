export const MAX_IMAGE_PIXELS = 12_000_000;
export const MAX_IMAGE_SIDE = 8192;
export const MAX_FILE_BYTES = 32 * 1024 * 1024;

export function assertImageSize(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error("Dimensi gambar tidak valid.");
  if (width > MAX_IMAGE_SIDE || height > MAX_IMAGE_SIDE || width * height > MAX_IMAGE_PIXELS) {
    throw new Error("Gambar melebihi batas 12 megapiksel atau sisi 8192 px. Perkecil gambar sebelum mengunggah.");
  }
}

/** Read dimensions before browser decoding; reject unusually large JPEG headers. */
export function imageHeaderSize(bytes: Uint8Array, mime: string): [number, number] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let size: [number, number] | undefined;
  if (mime === "image/png" && bytes.length >= 24 && bytes.slice(0, 8).join() === "137,80,78,71,13,10,26,10" && String.fromCharCode(...bytes.slice(12, 16)) === "IHDR") {
    size = [view.getUint32(16), view.getUint32(20)];
  } else if (mime === "image/jpeg" && bytes[0] === 255 && bytes[1] === 216) {
    let offset = 2;
    while (offset + 3 < bytes.length) {
      if (bytes[offset++] !== 255) break;
      while (bytes[offset] === 255) offset++;
      const marker = bytes[offset++];
      if (marker === 217 || marker === 218) break;
      if (marker === 1 || (marker >= 208 && marker <= 215)) continue;
      if (offset + 2 > bytes.length) break;
      const length = view.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) break;
      if (marker >= 192 && marker <= 207 && ![196, 200, 204].includes(marker) && length >= 7) {
        size = [view.getUint16(offset + 5), view.getUint16(offset + 3)]; break;
      }
      offset += length;
    }
  } else if (mime === "image/webp" && bytes.length >= 30 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") {
    const kind = String.fromCharCode(...bytes.slice(12, 16));
    const uint24 = (offset: number) => bytes[offset] + bytes[offset + 1] * 256 + bytes[offset + 2] * 65536;
    if (kind === "VP8X") size = [uint24(24) + 1, uint24(27) + 1];
    else if (kind === "VP8L" && bytes[20] === 47) size = [1 + (view.getUint32(21, true) & 0x3fff), 1 + ((view.getUint32(21, true) >>> 14) & 0x3fff)];
    else if (kind === "VP8 " && bytes[23] === 157 && bytes[24] === 1 && bytes[25] === 42) size = [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
  }
  if (!size) throw new Error("Header gambar tidak terbaca. Simpan ulang sebagai PNG, JPG, atau WEBP standar.");
  assertImageSize(...size);
  return size;
}

export function stripeRegions(width: number, height: number, stripeHeight = 128) {
  assertImageSize(width, height);
  if (!Number.isInteger(stripeHeight) || stripeHeight < 1) throw new Error("Invalid stripe height");
  return Array.from({ length: Math.ceil(height / stripeHeight) }, (_, index) => ({ y: index * stripeHeight, height: Math.min(stripeHeight, height - index * stripeHeight) }));
}
