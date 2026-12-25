/**
 * Pure-JS, Zero-Dependency RFC 1951 (Deflate) & RFC 1950 (Zlib) Inflate + Stored-Zlib Deflate.
 * Enables 100% browser-RAM ZUGFeRD 2.3 / Factur-X PDF/A-3 FlateDecode XML extraction with
 * ZERO external scripts, ZERO WASM fetches, and strict decompression cap (10 MiB).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.LiebreichInflate = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_OUT_BYTES = 10 * 1024 * 1024; // 10 MiB zip-bomb safety cap

  const LEN_BASE = [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
    35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
  ];
  const LEN_EXTRA = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
    3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
  ];
  const DIST_BASE = [
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
    257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
  ];
  const DIST_EXTRA = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
  ];
  const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  function buildHuffman(lengths) {
    const maxBits = 15;
    const count = new Int32Array(maxBits + 1);
    for (let i = 0; i < lengths.length; i++) {
      const l = lengths[i];
      if (l > 0) count[l]++;
    }
    const offs = new Int32Array(maxBits + 1);
    let sum = 0;
    for (let b = 1; b <= maxBits; b++) {
      offs[b] = sum;
      sum += count[b];
    }
    const symbols = new Int32Array(sum);
    for (let i = 0; i < lengths.length; i++) {
      const l = lengths[i];
      if (l > 0) symbols[offs[l]++] = i;
    }
    return { count, symbols };
  }

  // Precomputed fixed Huffman tables (RFC 1951 section 3.2.6)
  const FIXED_LIT_LENGTHS = new Uint8Array(288);
  for (let i = 0; i <= 143; i++) FIXED_LIT_LENGTHS[i] = 8;
  for (let i = 144; i <= 255; i++) FIXED_LIT_LENGTHS[i] = 9;
  for (let i = 256; i <= 279; i++) FIXED_LIT_LENGTHS[i] = 7;
  for (let i = 280; i <= 287; i++) FIXED_LIT_LENGTHS[i] = 8;
  const FIXED_DIST_LENGTHS = new Uint8Array(32).fill(5);
  const FIXED_LIT_TABLE = buildHuffman(FIXED_LIT_LENGTHS);
  const FIXED_DIST_TABLE = buildHuffman(FIXED_DIST_LENGTHS);

  function inflateRaw(input, maxBytes = MAX_OUT_BYTES) {
    const src = input instanceof Uint8Array ? input : new Uint8Array(input);
    const len = src.length;
    let bytePos = 0;
    let bitBuf = 0;
    let bitCnt = 0;

    let out = new Uint8Array(Math.min(Math.max(len * 4, 1024), maxBytes));
    let outPos = 0;

    function ensureOut(needed) {
      const target = outPos + needed;
      if (target > maxBytes) {
        throw new Error("Decompressed stream exceeds 10 MiB safety cap");
      }
      if (target <= out.length) return;
      let nextSize = out.length * 2;
      while (nextSize < target) nextSize *= 2;
      if (nextSize > maxBytes) nextSize = maxBytes;
      const grown = new Uint8Array(nextSize);
      grown.set(out.subarray(0, outPos));
      out = grown;
    }

    function readBits(n) {
      while (bitCnt < n) {
        if (bytePos >= len) throw new Error("Unexpected EOF in deflate stream");
        bitBuf |= src[bytePos++] << bitCnt;
        bitCnt += 8;
      }
      const val = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCnt -= n;
      return val;
    }

    function decodeSymbol(table) {
      let code = 0;
      let first = 0;
      let index = 0;
      for (let bits = 1; bits <= 15; bits++) {
        code |= readBits(1);
        const cnt = table.count[bits];
        if (code - cnt < first) {
          return table.symbols[index + (code - first)];
        }
        index += cnt;
        first = (first + cnt) << 1;
        code <<= 1;
      }
      throw new Error("Invalid Huffman code in deflate stream");
    }

    let bfinal = 0;
    do {
      bfinal = readBits(1);
      const btype = readBits(2);

      if (btype === 0) {
        // Stored (uncompressed) block
        bitBuf = 0;
        bitCnt = 0;
        if (bytePos + 4 > len) throw new Error("Truncated stored block header");
        const blockLen = src[bytePos] | (src[bytePos + 1] << 8);
        const nlen = src[bytePos + 2] | (src[bytePos + 3] << 8);
        bytePos += 4;
        if ((blockLen ^ 0xffff) !== nlen) throw new Error("Corrupted stored block length");
        if (bytePos + blockLen > len) throw new Error("Truncated stored block payload");
        ensureOut(blockLen);
        out.set(src.subarray(bytePos, bytePos + blockLen), outPos);
        outPos += blockLen;
        bytePos += blockLen;
      } else if (btype === 1 || btype === 2) {
        let litTable;
        let distTable;

        if (btype === 1) {
          litTable = FIXED_LIT_TABLE;
          distTable = FIXED_DIST_TABLE;
        } else {
          const hlit = readBits(5) + 257;
          const hdist = readBits(5) + 1;
          const hclen = readBits(4) + 4;
          if (hlit > 286 || hdist > 30) throw new Error("Invalid dynamic Huffman header");

          const clLengths = new Uint8Array(19);
          for (let i = 0; i < hclen; i++) {
            clLengths[CL_ORDER[i]] = readBits(3);
          }
          const clTable = buildHuffman(clLengths);

          const totalCodes = hlit + hdist;
          const allLengths = new Uint8Array(totalCodes);
          let idx = 0;
          while (idx < totalCodes) {
            const sym = decodeSymbol(clTable);
            if (sym < 16) {
              allLengths[idx++] = sym;
            } else if (sym === 16) {
              if (idx === 0) throw new Error("Invalid repeat-previous code length");
              const rep = readBits(2) + 3;
              const prev = allLengths[idx - 1];
              if (idx + rep > totalCodes) throw new Error("Code length overflow");
              for (let r = 0; r < rep; r++) allLengths[idx++] = prev;
            } else if (sym === 17) {
              const rep = readBits(3) + 3;
              if (idx + rep > totalCodes) throw new Error("Code length zero overflow");
              idx += rep;
            } else if (sym === 18) {
              const rep = readBits(7) + 11;
              if (idx + rep > totalCodes) throw new Error("Code length long zero overflow");
              idx += rep;
            } else {
              throw new Error("Invalid code-length symbol");
            }
          }

          litTable = buildHuffman(allLengths.subarray(0, hlit));
          distTable = buildHuffman(allLengths.subarray(hlit, totalCodes));
        }

        for (;;) {
          const sym = decodeSymbol(litTable);
          if (sym < 256) {
            ensureOut(1);
            out[outPos++] = sym;
          } else if (sym === 256) {
            break;
          } else {
            const lenIdx = sym - 257;
            if (lenIdx < 0 || lenIdx >= LEN_BASE.length) {
              throw new Error("Invalid length symbol");
            }
            const copyLen = LEN_BASE[lenIdx] + (LEN_EXTRA[lenIdx] ? readBits(LEN_EXTRA[lenIdx]) : 0);
            const distSym = decodeSymbol(distTable);
            if (distSym < 0 || distSym >= DIST_BASE.length) {
              throw new Error("Invalid distance symbol");
            }
            const dist = DIST_BASE[distSym] + (DIST_EXTRA[distSym] ? readBits(DIST_EXTRA[distSym]) : 0);
            if (dist > outPos) throw new Error("Distance exceeds output buffer");

            ensureOut(copyLen);
            let srcIdx = outPos - dist;
            for (let k = 0; k < copyLen; k++) {
              out[outPos++] = out[srcIdx++];
            }
          }
        }
      } else {
        throw new Error("Reserved deflate block type 3");
      }
    } while (!bfinal);

    return out.subarray(0, outPos);
  }

  function inflateZlib(input, maxBytes = MAX_OUT_BYTES) {
    const src = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (src.length < 6) throw new Error("Zlib stream too short");
    const cmf = src[0];
    const flg = src[1];
    if ((cmf & 0x0f) !== 8) throw new Error("Unsupported zlib compression method");
    if (((cmf << 8) + flg) % 31 !== 0) throw new Error("Invalid zlib header check bits");
    let offset = 2;
    if (flg & 0x20) offset += 4; // FDICT
    if (offset >= src.length - 4) throw new Error("Truncated zlib payload");
    return inflateRaw(src.subarray(offset, src.length - 4), maxBytes);
  }

  function adler32(bytes) {
    let a = 1;
    let b = 0;
    for (let i = 0; i < bytes.length; i++) {
      a = (a + bytes[i]) % 65521;
      b = (b + a) % 65521;
    }
    return ((b << 16) | a) >>> 0;
  }

  /**
   * Wrap raw bytes in a valid RFC 1950 Zlib FlateDecode stream (stored blocks)
   * for in-browser ZUGFeRD PDF/A-3 interactive demos.
   */
  function deflateStoredZlib(input) {
    const src = input instanceof Uint8Array ? input : new Uint8Array(input);
    const maxBlock = 65535;
    const chunks = [];
    // Zlib header: CMF=0x78 (deflate 32K window), FLG=0x01 (check bits valid)
    chunks.push(new Uint8Array([0x78, 0x01]));
    let offset = 0;
    do {
      const remaining = src.length - offset;
      const size = Math.min(remaining, maxBlock);
      const isFinal = offset + size >= src.length ? 1 : 0;
      const hdr = new Uint8Array(5);
      hdr[0] = isFinal;
      hdr[1] = size & 0xff;
      hdr[2] = (size >>> 8) & 0xff;
      const nsize = size ^ 0xffff;
      hdr[3] = nsize & 0xff;
      hdr[4] = (nsize >>> 8) & 0xff;
      chunks.push(hdr);
      chunks.push(src.subarray(offset, offset + size));
      offset += size;
    } while (offset < src.length);

    const chk = adler32(src);
    chunks.push(new Uint8Array([(chk >>> 24) & 0xff, (chk >>> 16) & 0xff, (chk >>> 8) & 0xff, chk & 0xff]));

    let total = 0;
    for (const c of chunks) total += c.length;
    const result = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
      result.set(c, pos);
      pos += c.length;
    }
    return result;
  }

  return { inflateRaw, inflateZlib, deflateStoredZlib };
});
