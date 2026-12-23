// =============================================================================
// TTS Edge Neural - Lồng tiếng realtime cho VaxPlayer (type TTS)
// Engine: Bing Translator TTS (HTTP) -> Edge Read-Aloud (WebSocket) -> Google
// Dự phòng: Google Translate TTS (HTTP, app tự tải audioUrl)
// App gọi: getVoices() -> danh sách giọng ; synthesize(json) -> audio từng câu phụ đề
// =============================================================================

var RAW = "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/";
var EDGE_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
var EDGE_VER = "143.0.3650.75";
var EDGE_WSS = "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1";
var EDGE_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0";

// id -> cấu hình giọng
var VOICES = [
    { id: "edge_hoaimy", name: "vi-VN-HoaiMyNeural", g: "Female", displayName: "Hoài My (Nữ Bắc)", gender: "female", description: "Giọng nữ miền Bắc, tự nhiên" },
    { id: "edge_ava", name: "en-US-AvaMultilingualNeural", g: "Female", displayName: "Ava (Nữ Bắc - trẻ)", gender: "female", description: "Giọng nữ trẻ, đọc tiếng Việt" },
    { id: "edge_emma", name: "en-US-EmmaMultilingualNeural", g: "Female", displayName: "Emma (Nữ Bắc - ấm)", gender: "female", description: "Giọng nữ ấm, đọc tiếng Việt" },
    { id: "edge_namminh", name: "vi-VN-NamMinhNeural", g: "Male", displayName: "Nam Minh (Nam Bắc)", gender: "male", description: "Giọng nam miền Bắc, trầm ấm" },
    { id: "google_vi", name: "google", g: "Female", displayName: "Google (Nữ - Nhanh nhất)", gender: "female", description: "Google Translate, nhẹ và nhanh" }
];

function getManifest() {
    return JSON.stringify({
        id: "tts_edge",
        name: "TTS Edge Neural (Lồng tiếng Việt)",
        version: "1.1.0",
        baseUrl: "https://speech.platform.bing.com",
        iconUrl: RAW + "tts_edge.ico",
        isEnabled: true,
        isAdult: false,
        type: "TTS",
        layoutType: "VERTICAL",
        playerType: "exoplayer"
    });
}

function getVoices() {
    var list = [];
    for (var i = 0; i < VOICES.length; i++) {
        var v = VOICES[i];
        list.push({
            id: v.id,
            displayName: v.displayName,
            name: v.displayName,
            gender: v.gender,
            category: "TTS Edge Neural",
            description: v.description,
            engineType: "js_api",
            sampleUrl: RAW + "tts_samples/" + v.id + ".mp3",
            isSubtitleToVoice: false,
            isPro: false
        });
    }
    return JSON.stringify({ voices: list });
}

function getModels() { return getVoices(); }

// ---------------------------------------------------------------------------
// synthesize: input JSON {voiceId, rawVoiceId, text, durationMs, rate, ...}
// output JSON {format:"mp3", audioBase64} hoặc {format:"mp3", audioUrl}
// ---------------------------------------------------------------------------
function synthesize(input) {
    var req = input;
    if (typeof req === "string") { try { req = JSON.parse(req); } catch (e) { req = { text: input }; } }
    req = req || {};
    var text = _cleanText(req.text || req.srtText || "");
    if (!text) return "";
    var voice = _findVoice(req.rawVoiceId || req.voiceId || "");
    var pct = _ratePercent(text, Number(req.rate) || 1, Number(req.durationMs) || 0);

    if (voice.name !== "google") {
        var b64 = _bingSynth(text, voice, pct) || _edgeSynth(text, voice, pct);
        if (b64) return JSON.stringify({ format: "mp3", audioBase64: b64 });
        _warn("TTS Edge lỗi, tạm dùng giọng Google");
    }
    return JSON.stringify({ format: "mp3", audioUrl: _googleUrl(text, pct), headers: { "User-Agent": "Mozilla/5.0" } });
}

var _warned = 0;
function _warn(m) {
    var now = Date.now();
    if (now - _warned > 60000) { _warned = now; try { toast(m); } catch (e) {} }
}

// ---------------------------------------------------------------------------
// Bing Translator TTS (HTTP POST, cùng giọng Neural của Edge). Token sống ~1 giờ
// ---------------------------------------------------------------------------
var BING_UA = "Mozilla/5.0 (Linux; Android 13; SM-S908B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
var _bing = { ig: "", iid: "", key: "", token: "", exp: 0, n: 0 };

function _bingToken(force) {
    if (!force && _bing.token && Date.now() < _bing.exp) return true;
    var r = httpRequest("https://www.bing.com/translator", { method: "GET", headers: { "User-Agent": BING_UA, "Accept-Language": "vi-VN,vi;q=0.9" }, timeoutMs: 8000 });
    var h = (r && r.body) ? String(r.body) : "";
    var ig = /IG:"([0-9A-F]+)"/.exec(h);
    var iid = /data-iid="(translator\.\d+)"/.exec(h);
    var ap = /params_AbusePreventionHelper\s*=\s*\[(\d+),"([^"]+)",(\d+)\]/.exec(h);
    if (!ig || !ap) return false;
    _bing = { ig: ig[1], iid: iid ? iid[1] : "translator.5023", key: ap[1], token: ap[2],
        exp: Date.now() + Math.min(Number(ap[3]) || 3600000, 3600000) - 120000, n: 1 };
    return true;
}

function _bingSynth(text, voice, pct) {
    if (typeof httpRequest !== "function") return "";
    for (var attempt = 0; attempt < 2; attempt++) {
        if (!_bingToken(attempt > 0)) return "";
        var ssml = "<speak version='1.0' xml:lang='vi-VN'><voice xml:lang='vi-VN' xml:gender='" + voice.g +
            "' name='" + voice.name + "'><prosody rate='" + (pct >= 0 ? "+" : "") + pct + "%'>" + _xml(text) +
            "</prosody></voice></speak>";
        _bing.n++;
        var r = httpRequest("https://www.bing.com/tfettts?isVertical=1&&IG=" + _bing.ig + "&IID=" + _bing.iid + "." + _bing.n, {
            method: "POST",
            headers: { "User-Agent": BING_UA, "Content-Type": "application/x-www-form-urlencoded", "Referer": "https://www.bing.com/translator" },
            body: "ssml=" + encodeURIComponent(ssml) + "&token=" + encodeURIComponent(_bing.token) + "&key=" + encodeURIComponent(_bing.key),
            responseEncoding: "base64",
            timeoutMs: 8000
        });
        var b = r && r.body ? String(r.body) : "";
        if (r && r.status === 200 && b.length > 400 && b.charAt(0) !== "{") return b;
        _bing.exp = 0;
    }
    return "";
}

function _findVoice(id) {
    id = String(id || "").replace(/^(offline_|plugin_|tts_edge_|vaxpro2_|vaxpro_)+/, "");
    for (var i = 0; i < VOICES.length; i++) {
        if (VOICES[i].id === id || VOICES[i].name === id) return VOICES[i];
    }
    for (var j = 0; j < VOICES.length; j++) {
        if (id && id.indexOf(VOICES[j].id) >= 0) return VOICES[j];
    }
    return VOICES[0];
}

function _cleanText(t) {
    return String(t)
        .replace(/<[^>]+>/g, " ")
        .replace(/\{\\[^}]*\}/g, " ")
        .replace(/\[[^\]]*\]|♪+/g, " ")
        .replace(/^\s*-\s*/gm, "")
        .replace(/\s+/g, " ")
        .trim();
}

// Tốc độ: rate người dùng chọn + tự tăng tốc khi câu dài hơn thời lượng phụ đề
function _ratePercent(text, rate, durationMs) {
    var pct = Math.round((rate - 1) * 100);
    if (durationMs > 300) {
        var words = text.split(" ").length;
        var needMs = words * 260 * (1 + pct / 100 > 0.3 ? 1 / (1 + pct / 100) : 1);
        if (needMs > durationMs) pct += Math.round((needMs / durationMs - 1) * 100);
    }
    if (pct > 80) pct = 80;
    if (pct < -50) pct = -50;
    return pct;
}

function _xml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function _uuid() {
    var h = "0123456789abcdef", s = "";
    for (var i = 0; i < 32; i++) s += h.charAt(Math.floor(Math.random() * 16));
    return s;
}

function _jsDate() {
    var d = new Date(), D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return D[d.getUTCDay()] + " " + M[d.getUTCMonth()] + " " + p(d.getUTCDate()) + " " + d.getUTCFullYear() + " " +
        p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()) + " GMT+0000 (Coordinated Universal Time)";
}

// "vi-VN-HoaiMyNeural" -> "Microsoft Server Speech Text to Speech Voice (vi-VN, HoaiMyNeural)"
function _fullName(n) {
    var m = /^([a-z]{2,3}-[A-Z]{2})-(.+)$/.exec(n);
    return m ? "Microsoft Server Speech Text to Speech Voice (" + m[1] + ", " + m[2] + ")" : n;
}

function _muid() { return _uuid().toUpperCase(); }

function _edgeSynth(text, voice, pct) {
    if (typeof wsRequest !== "function") return "";
    var cid = _uuid();
    var url = EDGE_WSS + "?TrustedClientToken=" + EDGE_TOKEN + "&ConnectionId=" + cid +
        "&Sec-MS-GEC=" + _secMsGec() + "&Sec-MS-GEC-Version=2-" + EDGE_VER;
    var ts = _jsDate();
    var cfg = "X-Timestamp:" + ts + "\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n" +
        '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"true","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n';
    var body = _xml(text);
    var ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>" +
        "<voice name='" + _fullName(voice.name) + "'><prosody pitch='+0Hz' rate='" + (pct >= 0 ? "+" : "") + pct + "%' volume='+0%'>" +
        body + "</prosody></voice></speak>";
    var msg = "X-RequestId:" + _uuid() + "\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:" + ts + "Z\r\nPath:ssml\r\n\r\n" + ssml;

    for (var attempt = 0; attempt < 2; attempt++) {
        var res = wsRequest(url, {
            headers: {
                "User-Agent": EDGE_UA,
                "Origin": "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
                "Pragma": "no-cache",
                "Cache-Control": "no-cache",
                "Accept-Language": "en-US,en;q=0.9",
                "Cookie": "muid=" + _muid() + ";"
            },
            noCookie: true,
            send: [cfg, msg],
            collectMode: "binary",
            binaryHeaderMarker: "Path:audio\r\n",
            stopWhenTextContains: "Path:turn.end",
            timeoutMs: 9000,
            idleTimeoutMs: 1500,
            connectTimeoutMs: 5000,
            pingIntervalMs: 0
        });
        if (res && res.audioBase64 && res.audioBytes > 200) return res.audioBase64;
        // 403 do lệch giờ -> tạo lại token
        _gecCache.win = -1;
    }
    return "";
}

function _googleUrl(text, pct) {
    if (text.length > 200) text = text.substring(0, 200);
    var speed = 1 + pct / 100;
    if (speed < 0.3) speed = 0.3;
    if (speed > 1.8) speed = 1.8;
    return "https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&ttsspeed=" +
        speed.toFixed(2) + "&q=" + encodeURIComponent(text);
}

// ---------------------------------------------------------------------------
// Sec-MS-GEC v2 (port từ edge-tts 7.4.x drm.py): "<CS64 16 hex>-<SHA256 64 hex>"
// Token đổi mỗi 5 phút -> cache
// ---------------------------------------------------------------------------
var _gecCache = { win: -1, val: "" };

function _secMsGec() {
    var secs = Math.floor(Date.now() / 1000) + 11644473600;
    secs -= secs % 300;
    if (_gecCache.win === secs) return _gecCache.val;
    var str = String(secs) + "0000000" + EDGE_TOKEN; // ticks = secs * 1e7 (100ns)
    var data = [];
    for (var i = 0; i < str.length; i++) data.push(str.charCodeAt(i) & 0xff);
    var digest = _gSha(data);
    var cs = _gCs64(data, digest);
    var out = _hexLE(cs[0]) + _hexLE(cs[1]) + "-";
    for (var k = 0; k < 32; k++) out += (digest[k] < 16 ? "0" : "") + digest[k].toString(16);
    _gecCache = { win: secs, val: out.toUpperCase() };
    return _gecCache.val;
}

function _hexLE(w) {
    var s = "";
    for (var i = 0; i < 4; i++) { var b = (w >>> (8 * i)) & 0xff; s += (b < 16 ? "0" : "") + b.toString(16); }
    return s;
}

var _SH_INIT = [0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19];
var _SH_STATE = [0xFD9FBEA2, 0x91243CE7, 0xBE499094, 0xCD2E1E0A, 0x6C006F49, 0x04BD35AB, 0xFEB0A7E4, 0x03EFFBD2];
var _SH_SCHED = [0xEB24BF9E, 0x1558691F, 0xA0C09EE2, 0x0CFA32BA, 0xA622EE8C, 0xD1DD9491, 0xC0DD25A0, 0xF9E70AB6,
    0xF0C31573, 0x7058CE4E, 0x7188E606, 0x00E5AB33, 0xD258B060, 0x72766564];
var _SH_K = [0x428A2F98, 0x71374491, 0xB5C0FBCF, 0xE9B5DBA5, 0x3956C25B, 0x59F111F1, 0x923F82A4, 0xAB1C5ED5,
    0xD807AA98, 0x12835B01, 0x243185BE, 0x550C7DC3, 0x72BE5D74, 0x80DEB1FE, 0x9BDC06A7, 0xC19BF174,
    0xE49B69C1, 0xEFBE4786, 0x0FC19DC6, 0x240CA1CC, 0x2DE92C6F, 0x4A7484AA, 0x5CB0A9DC, 0x76F988DA,
    0x983E5152, 0xA831C66D, 0xB00327C8, 0xBF597FC7, 0xC6E00BF3, 0xD5A79147, 0x06CA6351, 0x14292967,
    0x27B70A85, 0x2E1B2138, 0x4D2C6DFC, 0x53380D13, 0x650A7354, 0x766A0ABB, 0x81C2C92E, 0x92722C85,
    0xA2BFE8A1, 0xA81A664B, 0xC24B8B70, 0xC76C51A3, 0xD192E819, 0xD6990624, 0xF40E3585, 0x106AA070,
    0x19A4C116, 0x1E376C08, 0x2748774C, 0x34B0BCB5, 0x391C0CB3, 0x4ED8AA4A, 0x5B9CCA4F, 0x682E6FF3,
    0x748F82EE, 0x78A5636F, 0x84C87814, 0x8CC70208, 0x90BEFFFA, 0xA4506CEB, 0xBEF9A3F7, 0xC67178F2];
var _SH_ADJ = 0xC9DC06A7;
var _CS_CO = [[0xE82E91B1, 0xB32700D0], [0x44DE24C6, 0x88DFF51D], [0x3BEB65BC, 0x29514038], [0xC89C5933, 0xB328CBDF],
    [0x8D1EC211, 0xD405B4D5], [0x314EF5D5, 0x26E55F3C], [0xE92491B1, 0x607801C6], [0xF0A5B9D5, 0x82B2C1FB],
    [0x06064CF3, 0xFA51A3DA], [0xDA79FA60, 0x207CC464], [0xBED20560, 0x3C3C74F3], [0x89F9C9F8, 0xD2D14B61],
    [0x35FA38C6, 0xBB04A2C1], [0xCB49E3C6, 0xC5626167]];

function _rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
function _rol16(x) { x = x >>> 0; return ((x << 16) | (x >>> 16)) >>> 0; }
function _mul(a, b) { return Math.imul(a, b) >>> 0; }
function _s0(x) { return (_rotr(x, 7) ^ _rotr(x, 18) ^ (x >>> 3)) >>> 0; }
function _s1(x) { return (_rotr(x, 17) ^ _rotr(x, 19) ^ (x >>> 10)) >>> 0; }

function _rounds(state, w, first) {
    var a = state[0], b = state[1], c = state[2], d = state[3], e = state[4], f = state[5], g = state[6], h = state[7];
    for (var i = first; i < 64; i++) {
        var k = (first === 14 && i === 14) ? _SH_ADJ : _SH_K[i];
        var t1 = (h + (_rotr(e, 6) ^ _rotr(e, 11) ^ _rotr(e, 25)) + ((g ^ (e & (f ^ g))) >>> 0) + k + w[i]) >>> 0;
        var t2 = ((_rotr(a, 2) ^ _rotr(a, 13) ^ _rotr(a, 22)) + (((a & b) | (c & (a | b))) >>> 0)) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    return [a, b, c, d, e, f, g, h];
}

function _expand(w, first) {
    for (var i = first; i < 64; i++) w.push((_s1(w[i - 2]) + w[i - 7] + _s0(w[i - 15]) + w[i - 16]) >>> 0);
}

function _be32(d, o) { return ((d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]) >>> 0; }

function _shaInit(d7) {
    var w = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ((d7[0] << 16) | (d7[1] << 8) | d7[2]) >>> 0, _be32(d7, 3)];
    for (var i = 16; i < 30; i++) {
        var v = _SH_SCHED[i - 16];
        if (i - 2 >= 14) v += (i === 16) ? ((_s1(w[i - 2]) ^ 0x000B92C0) >>> 0) : _s1(w[i - 2]);
        if (i - 7 >= 14) v += w[i - 7];
        if (i - 15 >= 14) v += (i === 29) ? ((_s0(w[i - 15]) ^ 0x059C0B80) >>> 0) : _s0(w[i - 15]);
        w.push(v >>> 0);
    }
    w.push(((_s1(w[28]) + w[23] + _s0(w[15]) + w[14] + _SH_ADJ - _SH_K[14]) % 4294967296 + 4294967296) % 4294967296 >>> 0);
    _expand(w, 31);
    var wk = _rounds(_SH_STATE, w, 14);
    var r = [];
    for (var j = 0; j < 8; j++) r.push((_SH_INIT[j] + wk[j]) >>> 0);
    return r;
}

function _gSha(data) {
    var len = 57 + data.length;
    var p = data.slice(7);
    p.push(0x80);
    var z = ((55 - len) % 64 + 64) % 64;
    for (var i = 0; i < z; i++) p.push(0);
    var bits = len * 8;
    p.push(0, 0, 0, 0, (bits >>> 24) & 0xff, (bits >>> 16) & 0xff, (bits >>> 8) & 0xff, bits & 0xff);
    var st = _shaInit(data.slice(0, 7));
    for (var o = 0; o < p.length; o += 64) {
        var w = [];
        for (var k = 0; k < 16; k++) w.push(_be32(p, o + 4 * k));
        _expand(w, 16);
        var wk = _rounds(st, w, 0);
        for (var j = 0; j < 8; j++) st[j] = (st[j] + wk[j]) >>> 0;
    }
    var out = [];
    for (var m = 0; m < 8; m++) out.push((st[m] >>> 24) & 0xff, (st[m] >>> 16) & 0xff, (st[m] >>> 8) & 0xff, st[m] & 0xff);
    return out;
}

function _gCs64(data, dg) {
    var ka = (((dg[0] | (dg[1] << 8) | (dg[2] << 16) | (dg[3] << 24)) >>> 0) | 1) >>> 0;
    var kb = (((dg[4] | (dg[5] << 8) | (dg[6] << 16) | (dg[7] << 24)) >>> 0) | 1) >>> 0;
    var fac = [_mul(ka, 0x82893933), _mul(kb, 0x82893933)];
    var terms = [], offs = [], i;
    for (i = 0; i < _CS_CO.length; i++) { terms.push(_mul(_CS_CO[i][0], fac[i % 2])); offs.push(_CS_CO[i][1]); }
    var b = [0].concat(data);
    while (b.length % 4) b.push(0);
    var words = [];
    for (i = 0; i < b.length; i += 4) words.push((b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0);
    if (words.length % 2) words.push(0);
    for (i = 0; i < words.length; i++) {
        var wd = words[i];
        var term = _mul(wd, i % 2 === 0 ? ka : kb);
        var off = _mul(_rol16(wd), i % 2 === 0 ? 0xEF0569FB : 0xC31713DB);
        if (i === 0) { term = (term + _mul(0xF2F90B1A, fac[0])) >>> 0; off = (off + 0x0B1A0000) >>> 0; }
        terms.push(term); offs.push(off);
    }
    var sAcc = 0, sLast = 0, state = 0, acc = 0, t, q;
    for (i = 0; i < terms.length; i += 2) {
        var x = terms[i], y = terms[i + 1];
        t = _rol16((offs[i] + x) >>> 0); q = _mul(t, 0x76F50F34);
        sAcc = (sAcc + ((_mul(_rol16(q), 0xC3EFEA97) + q) >>> 0)) >>> 0;
        t = _rol16((offs[i + 1] + y) >>> 0); q = _mul(t, 0x1881CE3C);
        sLast = (_mul(_rol16(q), 0x35BD1EC9) + q) >>> 0;
        sAcc = (sAcc + sLast) >>> 0;
        state = (_mul(state, ka) + x) >>> 0;
        state = _mul(_rol16(state), 0xCF98B111);
        state = _mul(_rol16(state), 0x87085B9F);
        state = _mul(_rol16(state), 0x12CEB96D);
        state = _mul(_rol16(state), 0x257E1D83);
        acc = (acc + state) >>> 0;
        t = (_mul(state, kb) + y) >>> 0;
        t = _mul(_rol16(t), 0xA27416F5);
        t = _mul(_rol16(t), 0xD38396FF);
        state = _mul(_rol16(_mul(_rol16(t), 0x7C932B89)), 0xBFA49F69);
        acc = (acc + state) >>> 0;
    }
    return [(sLast ^ state) >>> 0, (sAcc ^ acc) >>> 0];
}
