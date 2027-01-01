// =============================================================================
// VAAPP Plugin: PornDos  (https://www.porndos.com)
// Author: TheVinhLy  |  Version: 1.0.21
// Luồng lấy link:
//   1. parseMovieDetail → lấy thông tin phim, set episode.id = slug video
//   2. getUrlDetail(slug) → https://www.porndos.com/video/{slug}/
//   3. parseDetailResponse → tìm generate_mp4(b64, password, vids, id), giải mã
//      AES-256-CBC + PBKDF2-SHA512 lấy session_key, trả URL API ok.ru (isEmbed:true)
//   4. parseEmbedResponse → parse JSON từ api.ok.ru lấy link MP4 chất lượng cao nhất
// =============================================================================

var BASE = "https://www.porndos.com";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function absUrl(u) {
    if (!u) return "";
    u = String(u).replace(/&amp;/g, "&").replace(/\\\//g, "/").trim();
    if (u.indexOf("//") === 0) return "https:" + u;
    if (u.indexOf("http") === 0) return u;
    if (u.charAt(0) === "/") return BASE + u;
    return BASE + "/" + u;
}

function decodeHtml(s) {
    return String(s || "")
        .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
        .replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

// "/video/slug-name_v123/" → "slug-name_v123"
function pathToSlug(href) {
    var m = String(href).match(/\/video\/([^"'?#|\s\/]+)/i);
    return m ? m[1] : "";
}

function pageFromUrl(url) {
    url = String(url || "").split("|")[0];
    var m = url.match(/\/(\d+)\/?$/) || url.match(/[?&]page=(\d+)/i);
    return m ? parseInt(m[1], 10) : 1;
}

function buildPagedUrl(base, page) {
    base = String(base).replace(/\/\d+\/?$/, "").replace(/\/$/, "");
    return page > 1 ? base + "/" + page + "/" : base + "/";
}

// -----------------------------------------------------------------------------
// Pure-ES5 Crypto cho QuickJS: Base64, Hex, UTF-8, SHA-512, PBKDF2-SHA512, AES-256-CBC
// -----------------------------------------------------------------------------
var _B64_MAP = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function b64ToBytes(str) {
    str = String(str || "").replace(/[^A-Za-z0-9+/=]/g, "");
    var out = [];
    for (var i = 0; i < str.length; i += 4) {
        var c1 = _B64_MAP.indexOf(str.charAt(i));
        var c2 = _B64_MAP.indexOf(str.charAt(i + 1));
        var ch3 = str.charAt(i + 2);
        var ch4 = str.charAt(i + 3);
        var c3 = (ch3 === "=" || ch3 === "") ? -1 : _B64_MAP.indexOf(ch3);
        var c4 = (ch4 === "=" || ch4 === "") ? -1 : _B64_MAP.indexOf(ch4);
        if (c1 < 0 || c2 < 0) break;
        out.push(((c1 << 2) | (c2 >> 4)) & 255);
        if (c3 >= 0) {
            out.push((((c2 & 15) << 4) | (c3 >> 2)) & 255);
            if (c4 >= 0) out.push((((c3 & 3) << 6) | c4) & 255);
        }
    }
    return out;
}

function hexToBytes(hex) {
    hex = String(hex || "").replace(/[^0-9a-fA-F]/g, "");
    var out = [];
    for (var i = 0; i + 1 < hex.length; i += 2) {
        out.push(parseInt(hex.substr(i, 2), 16));
    }
    return out;
}

function utf8ToBytes(str) {
    str = String(str || "");
    var out = [];
    for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c < 128) {
            out.push(c);
        } else if (c < 2048) {
            out.push(192 | (c >> 6), 128 | (c & 63));
        } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
            var c2 = str.charCodeAt(++i);
            var cp = 0x10000 + (((c & 0x3FF) << 10) | (c2 & 0x3FF));
            out.push(240 | (cp >> 18), 128 | ((cp >> 12) & 63), 128 | ((cp >> 6) & 63), 128 | (cp & 63));
        } else {
            out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
        }
    }
    return out;
}

function bytesToUtf8(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length;) {
        var b0 = bytes[i++];
        if (b0 < 128) {
            out += String.fromCharCode(b0);
        } else if ((b0 & 0xE0) === 0xC0) {
            out += String.fromCharCode(((b0 & 0x1F) << 6) | (bytes[i++] & 0x3F));
        } else if ((b0 & 0xF0) === 0xE0) {
            out += String.fromCharCode(((b0 & 0x0F) << 12) | ((bytes[i++] & 0x3F) << 6) | (bytes[i++] & 0x3F));
        } else {
            var cp = ((b0 & 0x07) << 18) | ((bytes[i++] & 0x3F) << 12) | ((bytes[i++] & 0x3F) << 6) | (bytes[i++] & 0x3F);
            cp -= 0x10000;
            out += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF));
        }
    }
    return out;
}

var _SHA512_H0 = [
    0x6a09e667 | 0, 0xf3bcc908 | 0, 0xbb67ae85 | 0, 0x84caa73b | 0,
    0x3c6ef372 | 0, 0xfe94f82b | 0, 0xa54ff53a | 0, 0x5f1d36f1 | 0,
    0x510e527f | 0, 0xade682d1 | 0, 0x9b05688c | 0, 0x2b3e6c1f | 0,
    0x1f83d9ab | 0, 0xfb41bd6b | 0, 0x5be0cd19 | 0, 0x137e2179 | 0
];

var _SHA512_K = [
    0x428a2f98 | 0, 0xd728ae22 | 0, 0x71374491 | 0, 0x23ef65cd | 0,
    0xb5c0fbcf | 0, 0xec4d3b2f | 0, 0xe9b5dba5 | 0, 0x8189dbbc | 0,
    0x3956c25b | 0, 0xf348b538 | 0, 0x59f111f1 | 0, 0xb605d019 | 0,
    0x923f82a4 | 0, 0xaf194f9b | 0, 0xab1c5ed5 | 0, 0xda6d8118 | 0,
    0xd807aa98 | 0, 0xa3030242 | 0, 0x12835b01 | 0, 0x45706fbe | 0,
    0x243185be | 0, 0x4ee4b28c | 0, 0x550c7dc3 | 0, 0xd5ffb4e2 | 0,
    0x72be5d74 | 0, 0xf27b896f | 0, 0x80deb1fe | 0, 0x3b1696b1 | 0,
    0x9bdc06a7 | 0, 0x25c71235 | 0, 0xc19bf174 | 0, 0xcf692694 | 0,
    0xe49b69c1 | 0, 0x9ef14ad2 | 0, 0xefbe4786 | 0, 0x384f25e3 | 0,
    0x0fc19dc6 | 0, 0x8b8cd5b5 | 0, 0x240ca1cc | 0, 0x77ac9c65 | 0,
    0x2de92c6f | 0, 0x592b0275 | 0, 0x4a7484aa | 0, 0x6ea6e483 | 0,
    0x5cb0a9dc | 0, 0xbd41fbd4 | 0, 0x76f988da | 0, 0x831153b5 | 0,
    0x983e5152 | 0, 0xee66dfab | 0, 0xa831c66d | 0, 0x2db43210 | 0,
    0xb00327c8 | 0, 0x98fb213f | 0, 0xbf597fc7 | 0, 0xbeef0ee4 | 0,
    0xc6e00bf3 | 0, 0x3da88fc2 | 0, 0xd5a79147 | 0, 0x930aa725 | 0,
    0x06ca6351 | 0, 0xe003826f | 0, 0x14292967 | 0, 0x0a0e6e70 | 0,
    0x27b70a85 | 0, 0x46d22ffc | 0, 0x2e1b2138 | 0, 0x5c26c926 | 0,
    0x4d2c6dfc | 0, 0x5ac42aed | 0, 0x53380d13 | 0, 0x9d95b3df | 0,
    0x650a7354 | 0, 0x8baf63de | 0, 0x766a0abb | 0, 0x3c77b2a8 | 0,
    0x81c2c92e | 0, 0x47edaee6 | 0, 0x92722c85 | 0, 0x1482353b | 0,
    0xa2bfe8a1 | 0, 0x4cf10364 | 0, 0xa81a664b | 0, 0xbc423001 | 0,
    0xc24b8b70 | 0, 0xd0f89791 | 0, 0xc76c51a3 | 0, 0x0654be30 | 0,
    0xd192e819 | 0, 0xd6ef5218 | 0, 0xd6990624 | 0, 0x5565a910 | 0,
    0xf40e3585 | 0, 0x5771202a | 0, 0x106aa070 | 0, 0x32bbd1b8 | 0,
    0x19a4c116 | 0, 0xb8d2d0c8 | 0, 0x1e376c08 | 0, 0x5141ab53 | 0,
    0x2748774c | 0, 0xdf8eeb99 | 0, 0x34b0bcb5 | 0, 0xe19b48a8 | 0,
    0x391c0cb3 | 0, 0xc5c95a63 | 0, 0x4ed8aa4a | 0, 0xe3418acb | 0,
    0x5b9cca4f | 0, 0x7763e373 | 0, 0x682e6ff3 | 0, 0xd6b2b8a3 | 0,
    0x748f82ee | 0, 0x5defb2fc | 0, 0x78a5636f | 0, 0x43172f60 | 0,
    0x84c87814 | 0, 0xa1f0ab72 | 0, 0x8cc70208 | 0, 0x1a6439ec | 0,
    0x90befffa | 0, 0x23631e28 | 0, 0xa4506ceb | 0, 0xde82bde9 | 0,
    0xbef9a3f7 | 0, 0xb2c67915 | 0, 0xc67178f2 | 0, 0xe372532b | 0,
    0xca273ece | 0, 0xea26619c | 0, 0xd186b8c7 | 0, 0x21c0c207 | 0,
    0xeada7dd6 | 0, 0xcde0eb1e | 0, 0xf57d4f7f | 0, 0xee6ed178 | 0,
    0x06f067aa | 0, 0x72176fba | 0, 0x0a637dc5 | 0, 0xa2c898a6 | 0,
    0x113f9804 | 0, 0xbef90dae | 0, 0x1b710b35 | 0, 0x131c471b | 0,
    0x28db77f5 | 0, 0x23047d84 | 0, 0x32caab7b | 0, 0x40c72493 | 0,
    0x3c9ebe0a | 0, 0x15c9bebc | 0, 0x431d67c4 | 0, 0x9c100d4c | 0,
    0x4cc5d4be | 0, 0xcb3e42b6 | 0, 0x597f299c | 0, 0xfc657e2a | 0,
    0x5fcb6fab | 0, 0x3ad6faec | 0, 0x6c44198c | 0, 0x4a475817 | 0
];

var _SHA512_WH = new Array(80);
var _SHA512_WL = new Array(80);

function sha512Compress(H, bytes, offset) {
    var WH = _SHA512_WH, WL = _SHA512_WL, K = _SHA512_K;
    var i, t1H, t1L, t2H, t2L, s0H, s0L, s1H, s1L, lo, hi, c;

    for (i = 0; i < 16; i++) {
        var j = offset + i * 8;
        WH[i] = (bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3];
        WL[i] = (bytes[j + 4] << 24) | (bytes[j + 5] << 16) | (bytes[j + 6] << 8) | bytes[j + 7];
    }
    for (i = 16; i < 80; i++) {
        var xH = WH[i - 15], xL = WL[i - 15];
        s0H = ((xH >>> 1) | (xL << 31)) ^ ((xH >>> 8) | (xL << 24)) ^ (xH >>> 7);
        s0L = ((xL >>> 1) | (xH << 31)) ^ ((xL >>> 8) | (xH << 24)) ^ ((xL >>> 7) | (xH << 25));

        xH = WH[i - 2]; xL = WL[i - 2];
        s1H = ((xH >>> 19) | (xL << 13)) ^ ((xL >>> 29) | (xH << 3)) ^ (xH >>> 6);
        s1L = ((xL >>> 19) | (xH << 13)) ^ ((xH >>> 29) | (xL << 3)) ^ ((xL >>> 6) | (xH << 26));

        var w7L = WL[i - 7] >>> 0, w7H = WH[i - 7] >>> 0;
        var w16L = WL[i - 16] >>> 0, w16H = WH[i - 16] >>> 0;
        lo = (s1L >>> 0) + w7L + (s0L >>> 0) + w16L;
        hi = (s1H >>> 0) + w7H + (s0H >>> 0) + w16H + Math.floor(lo / 4294967296);
        WL[i] = lo | 0;
        WH[i] = hi | 0;
    }

    var aH = H[0], aL = H[1], bH = H[2], bL = H[3];
    var cH = H[4], cL = H[5], dH = H[6], dL = H[7];
    var eH = H[8], eL = H[9], fH = H[10], fL = H[11];
    var gH = H[12], gL = H[13], hH = H[14], hL = H[15];

    for (i = 0; i < 80; i++) {
        var S1H = ((eH >>> 14) | (eL << 18)) ^ ((eH >>> 18) | (eL << 14)) ^ ((eL >>> 9) | (eH << 23));
        var S1L = ((eL >>> 14) | (eH << 18)) ^ ((eL >>> 18) | (eH << 14)) ^ ((eH >>> 9) | (eL << 23));
        var chH = (eH & fH) ^ (~eH & gH);
        var chL = (eL & fL) ^ (~eL & gL);

        var kIdx = i * 2;
        lo = (hL >>> 0) + (S1L >>> 0) + (chL >>> 0) + (K[kIdx + 1] >>> 0) + (WL[i] >>> 0);
        t1L = lo | 0;
        t1H = ((hH >>> 0) + (S1H >>> 0) + (chH >>> 0) + (K[kIdx] >>> 0) + (WH[i] >>> 0) + Math.floor(lo / 4294967296)) | 0;

        var S0H = ((aH >>> 28) | (aL << 4)) ^ ((aL >>> 2) | (aH << 30)) ^ ((aL >>> 7) | (aH << 25));
        var S0L = ((aL >>> 28) | (aH << 4)) ^ ((aH >>> 2) | (aL << 30)) ^ ((aH >>> 7) | (aL << 25));
        var majH = (aH & bH) ^ (aH & cH) ^ (bH & cH);
        var majL = (aL & bL) ^ (aL & cL) ^ (bL & cL);

        lo = (S0L >>> 0) + (majL >>> 0);
        t2L = lo | 0;
        t2H = ((S0H >>> 0) + (majH >>> 0) + Math.floor(lo / 4294967296)) | 0;

        hH = gH; hL = gL;
        gH = fH; gL = fL;
        fH = eH; fL = eL;

        lo = (dL >>> 0) + (t1L >>> 0);
        eL = lo | 0;
        eH = ((dH >>> 0) + (t1H >>> 0) + Math.floor(lo / 4294967296)) | 0;

        dH = cH; dL = cL;
        cH = bH; cL = bL;
        bH = aH; bL = aL;

        lo = (t1L >>> 0) + (t2L >>> 0);
        aL = lo | 0;
        aH = ((t1H >>> 0) + (t2H >>> 0) + Math.floor(lo / 4294967296)) | 0;
    }

    var pairs = [aH, aL, bH, bL, cH, cL, dH, dL, eH, eL, fH, fL, gH, gL, hH, hL];
    for (i = 0; i < 16; i += 2) {
        lo = (H[i + 1] >>> 0) + (pairs[i + 1] >>> 0);
        c = lo >= 4294967296 ? 1 : 0;
        H[i + 1] = lo | 0;
        H[i] = ((H[i] >>> 0) + (pairs[i] >>> 0) + c) | 0;
    }
}

function sha512Final(initState, prefixLen, dataBytes) {
    var H = initState.slice(0);
    var msg = dataBytes.slice(0);
    var totalBits = (prefixLen + msg.length) * 8;

    var idx = 0;
    while (idx + 128 <= msg.length) {
        sha512Compress(H, msg, idx);
        idx += 128;
    }

    var rem = msg.slice(idx);
    rem.push(0x80);
    while (rem.length % 128 !== 112) rem.push(0);
    for (var z = 0; z < 8; z++) rem.push(0);
    var hiBits = Math.floor(totalBits / 4294967296);
    var loBits = totalBits >>> 0;
    rem.push((hiBits >>> 24) & 255, (hiBits >>> 16) & 255, (hiBits >>> 8) & 255, hiBits & 255);
    rem.push((loBits >>> 24) & 255, (loBits >>> 16) & 255, (loBits >>> 8) & 255, loBits & 255);

    for (var p = 0; p < rem.length; p += 128) {
        sha512Compress(H, rem, p);
    }

    var digest = new Array(64);
    for (var i = 0; i < 16; i++) {
        var w = H[i];
        digest[i * 4] = (w >>> 24) & 255;
        digest[i * 4 + 1] = (w >>> 16) & 255;
        digest[i * 4 + 2] = (w >>> 8) & 255;
        digest[i * 4 + 3] = w & 255;
    }
    return digest;
}

function pbkdf2Sha512(passwordStr, saltBytes, iterations, keyLen) {
    var key = utf8ToBytes(passwordStr);
    if (key.length > 128) key = sha512Final(_SHA512_H0, 0, key);

    var ipad = new Array(128);
    var opad = new Array(128);
    for (var i = 0; i < 128; i++) {
        var kb = i < key.length ? key[i] : 0;
        ipad[i] = kb ^ 0x36;
        opad[i] = kb ^ 0x5c;
    }

    var ipadState = _SHA512_H0.slice(0);
    sha512Compress(ipadState, ipad, 0);
    var opadState = _SHA512_H0.slice(0);
    sha512Compress(opadState, opad, 0);

    function hmac(data) {
        var inner = sha512Final(ipadState, 128, data);
        return sha512Final(opadState, 128, inner);
    }

    var dk = [];
    var blockIndex = 1;
    while (dk.length < keyLen) {
        var blockInput = saltBytes.slice(0);
        blockInput.push(
            (blockIndex >>> 24) & 255,
            (blockIndex >>> 16) & 255,
            (blockIndex >>> 8) & 255,
            blockIndex & 255
        );
        var u = hmac(blockInput);
        var t = u.slice(0);
        for (var c = 1; c < iterations; c++) {
            u = hmac(u);
            for (var b = 0; b < 64; b++) t[b] ^= u[b];
        }
        for (var k = 0; k < 64 && dk.length < keyLen; k++) dk.push(t[k]);
        blockIndex++;
    }
    return dk;
}

var _AES_SBOX = [
    0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
    0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
    0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
    0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
    0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
    0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
    0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
    0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
    0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
    0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
    0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
    0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
    0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
    0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
    0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
    0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
];

var _AES_INV_SBOX = (function() {
    var inv = new Array(256);
    for (var i = 0; i < 256; i++) inv[_AES_SBOX[i]] = i;
    return inv;
})();

var _AES_RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

function aes256CbcDecrypt(key, iv, cipherBytes) {
    if (!cipherBytes.length || cipherBytes.length % 16 !== 0) return [];
    var w = new Array(240);
    var i, r;
    for (i = 0; i < 32; i++) w[i] = key[i];
    for (i = 32; i < 240; i += 4) {
        var t0 = w[i - 4], t1 = w[i - 3], t2 = w[i - 2], t3 = w[i - 1];
        if (i % 32 === 0) {
            var tmp = _AES_SBOX[t1] ^ _AES_RCON[(i / 32) - 1];
            t1 = _AES_SBOX[t2]; t2 = _AES_SBOX[t3]; t3 = _AES_SBOX[t0]; t0 = tmp;
        } else if (i % 32 === 16) {
            t0 = _AES_SBOX[t0]; t1 = _AES_SBOX[t1]; t2 = _AES_SBOX[t2]; t3 = _AES_SBOX[t3];
        }
        w[i]     = w[i - 32] ^ t0;
        w[i + 1] = w[i - 31] ^ t1;
        w[i + 2] = w[i - 30] ^ t2;
        w[i + 3] = w[i - 29] ^ t3;
    }

    function xtime(x) { return ((x << 1) ^ ((x & 0x80) ? 0x1b : 0)) & 255; }
    function mul(a, b) {
        var res = 0;
        for (var bit = 0; bit < 8; bit++) {
            if (b & 1) res ^= a;
            a = xtime(a);
            b >>= 1;
        }
        return res;
    }

    var out = new Array(cipherBytes.length);
    var prev = iv.slice(0, 16);
    var s = new Array(16);

    for (var pos = 0; pos < cipherBytes.length; pos += 16) {
        for (i = 0; i < 16; i++) s[i] = cipherBytes[pos + i] ^ w[224 + i];

        for (r = 13; r >= 0; r--) {
            // InvShiftRows
            var tmp1 = s[13]; s[13] = s[9]; s[9] = s[5]; s[5] = s[1]; s[1] = tmp1;
            var tmp2 = s[2]; s[2] = s[10]; s[10] = tmp2; tmp2 = s[6]; s[6] = s[14]; s[14] = tmp2;
            var tmp3 = s[3]; s[3] = s[7]; s[7] = s[11]; s[11] = s[15]; s[15] = tmp3;

            // InvSubBytes + AddRoundKey
            var rBase = r * 16;
            for (i = 0; i < 16; i++) s[i] = _AES_INV_SBOX[s[i]] ^ w[rBase + i];

            if (r > 0) {
                // InvMixColumns
                for (i = 0; i < 16; i += 4) {
                    var a0 = s[i], a1 = s[i + 1], a2 = s[i + 2], a3 = s[i + 3];
                    s[i]     = mul(a0, 14) ^ mul(a1, 11) ^ mul(a2, 13) ^ mul(a3, 9);
                    s[i + 1] = mul(a0, 9)  ^ mul(a1, 14) ^ mul(a2, 11) ^ mul(a3, 13);
                    s[i + 2] = mul(a0, 13) ^ mul(a1, 9)  ^ mul(a2, 14) ^ mul(a3, 11);
                    s[i + 3] = mul(a0, 11) ^ mul(a1, 13) ^ mul(a2, 9)  ^ mul(a3, 14);
                }
            }
        }

        for (i = 0; i < 16; i++) {
            out[pos + i] = s[i] ^ prev[i];
            prev[i] = cipherBytes[pos + i];
        }
    }

    var pad = out[out.length - 1];
    if (pad < 1 || pad > 16) return out;
    for (i = out.length - pad; i < out.length; i++) {
        if (out[i] !== pad) return out;
    }
    return out.slice(0, out.length - pad);
}

function decryptGenerateMp4(b64Str, password) {
    var jsonStr = bytesToUtf8(b64ToBytes(b64Str));
    var obj = JSON.parse(jsonStr);
    var iter = parseInt(obj.iterations, 10);
    if (!iter || iter <= 0) iter = 999;
    var salt = hexToBytes(obj.salt);
    var iv = hexToBytes(obj.iv);
    var ct = b64ToBytes(obj.ciphertext);
    var key = pbkdf2Sha512(password, salt, iter, 32);
    var plain = aes256CbcDecrypt(key, iv, ct);
    return bytesToUtf8(plain);
}

// =============================================================================
// NHÓM 1: CẤU HÌNH  (trong getManifest chỉ dùng string literal, không nối chuỗi)
// =============================================================================
function getManifest() {
    return JSON.stringify({
        "id": "porndos",
        "name": "PornDos",
        "version": "1.0.23",
        "description": "Free HD Porn Videos từ porndos.com",
        "author": "TheVinhLy",
        "baseUrl": "https://www.porndos.com",
        "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo/main/plugins/porndos.ico",
        "referrer": "https://www.porndos.com/",
        "isEnabled": true,
        "isAdult": true,
        "type": "MOVIE",
        "layoutType": "HORIZONTAL",
        "playerType": "exoplayer",
        "adblock": true,
        "debug": false
    });
}

function getHomeSections() {
    return JSON.stringify([
        { slug: "home",           title: "Mới Nhất",     type: "Horizontal", path: "" },
        { slug: "videos_70",      title: "Tất Cả Video", type: "Horizontal", path: "" },
        { slug: "most-viewed_83", title: "Xem Nhiều",    type: "Horizontal", path: "" },
        { slug: "top-rated_52",   title: "Đánh Giá Cao", type: "Horizontal", path: "" }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify([
        { name: "Mới Nhất",       slug: "home" },
        { name: "Tất Cả Video",   slug: "videos_70" },
        { name: "Xem Nhiều",      slug: "most-viewed_83" },
        { name: "Đánh Giá Cao",   slug: "top-rated_52" },
        { name: "Thể Loại",       slug: "categories_84" },
        { name: "Diễn Viên",      slug: "pornstars_43" },
        { name: "Studios",        slug: "studios_91" }
    ]);
}

function getFilterConfig() {
    return JSON.stringify({ sort: [], category: [] });
}

// =============================================================================
// NHÓM 2: SINH URL
// =============================================================================
function getUrlList(slug, filtersJson) {
    var filters = JSON.parse(filtersJson || "{}");
    var page = filters.page || 1;
    slug = String(slug || "home").split("|")[0].replace(/^\/+|\/+$/g, "");

    if (slug === "home" || slug === "") {
        return page > 1 ? BASE + "/" + page + "/" : BASE + "/";
    }
    return buildPagedUrl(BASE + "/" + slug, page);
}

function getUrlSearch(keyword, filtersJson) {
    var page = JSON.parse(filtersJson || "{}").page || 1;
    var kw = encodeURIComponent(String(keyword || "").trim()).replace(/%20/g, "+");
    return buildPagedUrl(BASE + "/search/" + kw, page);
}

function getUrlDetail(slug, datasend) {
    if (!slug) return "";
    slug = String(slug).split("|")[0];
    if (slug.indexOf("http") === 0) return slug;
    slug = slug.replace(/^\/+/, "").replace(/^video\//, "").replace(/\/+$/, "");
    return BASE + "/video/" + slug + "/";
}

function getUrlCategories() { return BASE + "/categories_84/"; }
function getUrlCountries()  { return ""; }
function getUrlYears()      { return ""; }

// =============================================================================
// NHÓM 3: PARSER
// =============================================================================
function parseItemBlocks(html, hrefRegex, itemQuality) {
    var items = [];
    var seen = {};
    var blocks = html.split(/<div\s+class="item"/i);
    blocks.shift();

    for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        var hm = b.match(hrefRegex);
        if (!hm) continue;

        var rawHref = hm[1];
        var id = itemQuality === "HD"
            ? pathToSlug(rawHref)
            : rawHref.replace(BASE, "").replace(/^\/|\/$/g, "");
        if (!id || seen[id]) continue;

        var im = b.match(/<img[^>]+data-src="([^"]+)"/i)
            || b.match(/<img[^>]+src="([^"]+)"/i);
        var tm = b.match(/<img[^>]+alt="([^"]+)"/i);

        var dur = "";
        if (itemQuality === "HD") {
            var durM = b.match(/<span[^>]*class="right"[^>]*>[\s\S]*?(\d{1,2}:\d{2}(?::\d{2})?)/i);
            if (durM) dur = durM[1];
        }

        seen[id] = true;
        items.push({
            id: id,
            title: tm ? decodeHtml(tm[1]) : id.replace(/_[vpcs]\d+$/, "").replace(/-/g, " "),
            posterUrl: im ? absUrl(im[1]) : "",
            description: dur,
            quality: itemQuality
        });
    }
    return items;
}

function parsePagination(html, url) {
    var current = pageFromUrl(url);
    var total = current;
    var pageRe = /href="[^"]*\/(\d+)\/"[^>]*title="Page \d+"/gi;
    var pm;
    while ((pm = pageRe.exec(html)) !== null) {
        var n = parseInt(pm[1], 10);
        if (n < 10000 && n > total) total = n;
    }
    return { currentPage: current, totalPages: total };
}

function parseListResponse(html, apiUrl) {
    var empty = JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
    try {
        html = String(html || "");
        var url = String(apiUrl || "");

        // ---- Trang Categories ----
        if (/\/categories_?\d*/i.test(url) && !/\/category\//i.test(url)) {
            return JSON.stringify({
                items: parseItemBlocks(html, /href="(https?:\/\/www\.porndos\.com\/category\/[^"]+)"/i, "CAT"),
                pagination: parsePagination(html, url)
            });
        }

        // ---- Trang Pornstars ----
        if (/\/pornstars/i.test(url)) {
            return JSON.stringify({
                items: parseItemBlocks(html, /href="(https?:\/\/www\.porndos\.com\/pornstar\/[^"]+)"/i, "ACTRESS"),
                pagination: parsePagination(html, url)
            });
        }

        // ---- Trang Studios ----
        if (/\/studios/i.test(url)) {
            return JSON.stringify({
                items: parseItemBlocks(html, /href="(https?:\/\/www\.porndos\.com\/studio\/[^"]+)"/i, "CAT"),
                pagination: parsePagination(html, url)
            });
        }

        // ---- Danh sách video ----
        return JSON.stringify({
            items: parseItemBlocks(html, /href="(https?:\/\/www\.porndos\.com\/video\/[^"]+)"/i, "HD"),
            pagination: parsePagination(html, url)
        });
    } catch (e) {
        console.log("parseListResponse lỗi: " + e);
        return empty;
    }
}

function parseSearchResponse(html, apiUrl) {
    return parseListResponse(html, apiUrl);
}

function extractTagLinks(sectionHtml, pathPrefix) {
    var out = [];
    var seen = {};
    var re = new RegExp('<a[^>]+href="(https?:\\/\\/www\\.porndos\\.com\\/' + pathPrefix + '\\/[^"\\/]+\\/?)"[^>]*>([\\s\\S]*?)<\\/a>', 'gi');
    var m;
    while ((m = re.exec(sectionHtml)) !== null) {
        var slug = m[1].replace(BASE, "").replace(/^\/|\/$/g, "");
        var name = decodeHtml(m[2]);
        if (name && slug && !seen[slug]) {
            seen[slug] = true;
            out.push("[" + name + "](" + slug + ")");
        }
    }
    return out;
}

function parseMovieDetail(html, apiUrl, datasend) {
    html = String(html || "");

    var id = pathToSlug(apiUrl || "");
    if (!id) {
        var c = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i);
        if (c) id = pathToSlug(c[1]);
    }

    // Title
    var t = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
        || html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i);
    var title = t ? decodeHtml(t[1]) : "Video";

    // Poster
    var p = html.match(/<link[^>]+fetchpriority="high"[^>]+href="([^"]+\.webp)"/i)
        || html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i)
        || html.match(/preview_url:\s*'([^']+)'/i);
    var poster = p ? absUrl(p[1]) : "";

    // Description
    var d = html.match(/<meta[^>]+itemprop="description"[^>]+content="([^"]*)"/i)
        || html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i);

    // Duration
    var dur = html.match(/(\d{1,2}:\d{2}(?::\d{2})?)/);

    // Quality cao nhất từ flashvars
    var qualityLabel = "HD";
    var qMatch = html.match(/video_alt_url3_text:\s*'([^']+)'/i)
        || html.match(/video_alt_url2_text:\s*'([^']+)'/i)
        || html.match(/video_alt_url_text:\s*'([^']+)'/i)
        || html.match(/video_url_text:\s*'([^']+)'/i);
    if (qMatch && qMatch[1]) qualityLabel = qMatch[1];

    // Chỉ lấy tags/diễn viên/studio trong khối .full-links của video hiện tại
    var linksIdx = html.indexOf('class="full-links"');
    var linksEnd = linksIdx !== -1 ? html.indexOf('class="full-right-col"', linksIdx) : -1;
    var linksSection = linksIdx !== -1
        ? html.substring(linksIdx, linksEnd !== -1 ? linksEnd : linksIdx + 6000)
        : html;

    var cats = extractTagLinks(linksSection, "category");
    if (cats.length === 0) {
        var vcMatch = html.match(/video_categories:\s*'([^']+)'/i);
        if (vcMatch) {
            vcMatch[1].split(",").forEach(function(c) {
                c = c.trim();
                if (c) cats.push(c);
            });
        }
    }
    var casts = extractTagLinks(linksSection, "pornstar");
    var studios = extractTagLinks(linksSection, "studio");

    return JSON.stringify({
        id: id,
        title: title,
        posterUrl: poster,
        backdropUrl: poster,
        description: d ? decodeHtml(d[1]) : "",
        servers: [{
            name: "PornDos",
            episodes: [{
                id: getUrlDetail(id),
                name: "Full",
                slug: id || "full"
            }]
        }],
        quality: qualityLabel,
        status: "Full",
        duration: dur ? dur[1] : "",
        casts: casts.join(", "),
        director: studios.join(", "),
        // TV không hiện mục "Diễn viên" -> đưa thêm diễn viên (kèm hyperlink) vào đầu mục Thể loại
        category: casts.concat(cats).join(", ")
    });
}

/**
 * Giải mã generate_mp4(...) trên trang video -> gọi API ok.ru (isEmbed: true)
 * để App fetch từ IP máy người dùng và chuyển JSON cho parseEmbedResponse().
 */
function parseDetailResponse(html, apiUrl, datasend) {
    html = String(html || "");
    var referer = BASE + "/";

    var gm = html.match(/generate_mp4\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*)['"]\s*\)/);
    if (gm) {
        try {
            var sessionKey = decryptGenerateMp4(gm[1], gm[2]);
            var vids = gm[3];
            console.log("parseDetailResponse: decrypted ok.ru sessionKey len=" + sessionKey.length);
            if (sessionKey) {
                var okUrl = "https://api.ok.ru/fb.do?application_key=CBAFJIICABABABABA"
                    + "&fields=video.url_tiny%2Cvideo.url_low%2Cvideo.url_high%2Cvideo.url_medium%2Cvideo.url_quadhd%2Cvideo.url_mobile%2Cvideo.url_ultrahd%2Cvideo.url_fullhd%2C"
                    + "&method=video.get"
                    + "&session_key=" + sessionKey
                    + "&vids=" + vids;
                return JSON.stringify({
                    url: okUrl,
                    isEmbed: true,
                    headers: {
                        "User-Agent": UA,
                        "Accept": "application/json, text/plain, */*"
                    },
                    subtitles: []
                });
            }
        } catch (err) {
            console.log("parseDetailResponse decrypt lỗi: " + err);
        }
    }

    // Dự phòng: tìm m3u8/mp4 trực tiếp (bỏ qua preview .webm và /get_stream/ vốn luôn trả lỗi)
    var m3u8Match = html.match(/["'](https?:\/\/[^"'\s]+\.m3u8[^"'\s]*)["']/i);
    if (m3u8Match && m3u8Match[1].indexOf("thorcdn.com") === -1) {
        return JSON.stringify({
            url: m3u8Match[1],
            isEmbed: false,
            mimeType: "application/x-mpegURL",
            headers: { "Referer": referer, "User-Agent": UA },
            subtitles: []
        });
    }

    console.log("parseDetailResponse: không tìm thấy generate_mp4 hoặc stream hợp lệ");
    return JSON.stringify({ url: "", isEmbed: false, headers: { "Referer": referer }, subtitles: [] });
}

/**
 * Parse JSON trả về từ https://api.ok.ru/fb.do?... lấy MP4 chất lượng cao nhất.
 */
function parseEmbedResponse(html, sourceUrl) {
    html = String(html || "");
    console.log("parseEmbedResponse: len=" + html.length + " head=" + html.substring(0, 200));

    try {
        var data = JSON.parse(html);
        if (data && data.videos && data.videos.length > 0) {
            var v = data.videos[0];
            var keys = [
                "url_ultrahd", "url_quadhd", "url_fullhd",
                "url_high", "url_medium", "url_low", "url_mobile", "url_tiny"
            ];
            for (var i = 0; i < keys.length; i++) {
                var u = v[keys[i]];
                if (u && typeof u === "string" && u.indexOf("http") === 0) {
                    console.log("parseEmbedResponse: picked " + keys[i]);
                    return JSON.stringify({
                        url: u,
                        isEmbed: false,
                        mimeType: "video/mp4",
                        headers: {
                            "User-Agent": UA
                        },
                        subtitles: []
                    });
                }
            }
        }
        if (data && data.error_msg) {
            console.log("parseEmbedResponse ok.ru error: " + data.error_code + " " + data.error_msg);
        }
    } catch (e) {
        console.log("parseEmbedResponse JSON parse lỗi: " + e);
    }

    // Dự phòng nếu source trả HTML chứa .m3u8/.mp4 hợp lệ
    var plain = html.replace(/\\\//g, "/");
    var m3u8Match = plain.match(/["'](https?:\/\/[^"'\s]+\.m3u8[^"'\s]*)["']/i);
    if (m3u8Match && m3u8Match[1].indexOf("thorcdn.com") === -1) {
        return JSON.stringify({
            url: m3u8Match[1],
            isEmbed: false,
            mimeType: "application/x-mpegURL",
            headers: { "Referer": BASE + "/", "User-Agent": UA },
            subtitles: []
        });
    }

    return JSON.stringify({ url: "", isEmbed: false });
}

// =============================================================================
// Categories / Countries / Years
// =============================================================================
function parseCategoriesResponse(html, apiUrl) {
    try {
        var list = parseItemBlocks(String(html || ""), /href="(https?:\/\/www\.porndos\.com\/category\/[^"]+)"/i, "CAT");
        return JSON.stringify(list.map(function(item) {
            return { name: item.title, slug: item.id };
        }));
    } catch (e) { return "[]"; }
}

function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }
