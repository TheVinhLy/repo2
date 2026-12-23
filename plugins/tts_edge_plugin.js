// =============================================================================
// TTS Lồng Tiếng Việt - plugin TTS cho VaxPlayer (type TTS)
// - Giọng Offline (Piper ONNX): app tự tải model về máy 1 lần, đọc trực tiếp trên máy,
//   không cần mạng khi xem phim -> nhanh và ổn định nhất.
// - Giọng Google (online): không tải gì, plugin chỉ trả link mp3 -> nhẹ nhất.
// App gọi: getVoices() -> danh sách giọng ; synthesize(json) -> chỉ dùng cho giọng online
// =============================================================================

var RAW = "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/";
var HF = "https://huggingface.co/rhasspy/piper-voices/resolve/main/vi/vi_VN/";

var VOICES = [
    {
        id: "google_vi", displayName: "Google (Nữ - Online nhanh)", gender: "female",
        description: "Không cần tải, cần mạng", engineType: "js_api"
    },
    {
        id: "piper_vais1000", displayName: "VAIS (Nữ Bắc - Offline)", gender: "female",
        description: "Tải 1 lần ~63MB, đọc không cần mạng", engineType: "onnx_piper", sizeMb: 63.2,
        onnxUrl: HF + "vais1000/medium/vi_VN-vais1000-medium.onnx",
        jsonUrl: HF + "vais1000/medium/vi_VN-vais1000-medium.onnx.json",
        sampleUrl: HF + "vais1000/medium/samples/speaker_0.mp3"
    },
    {
        id: "piper_25hours", displayName: "InfoRe (Nữ Bắc - Offline)", gender: "female",
        description: "Tải 1 lần ~63MB, đọc không cần mạng", engineType: "onnx_piper", sizeMb: 63.1,
        onnxUrl: HF + "25hours_single/low/vi_VN-25hours_single-low.onnx",
        jsonUrl: HF + "25hours_single/low/vi_VN-25hours_single-low.onnx.json",
        sampleUrl: HF + "25hours_single/low/samples/speaker_0.mp3"
    }
];

function getManifest() {
    return JSON.stringify({
        id: "tts_edge",
        name: "TTS Lồng Tiếng Việt",
        version: "1.2.0",
        baseUrl: "https://translate.google.com",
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
        var v = VOICES[i], o = {
            id: v.id,
            displayName: v.displayName,
            name: v.displayName,
            gender: v.gender,
            category: v.engineType === "onnx_piper" ? "Piper" : "TTS Lồng Tiếng Việt",
            description: v.description,
            engineType: v.engineType,
            isSubtitleToVoice: false,
            isPro: false
        };
        if (v.onnxUrl) { o.onnxUrl = v.onnxUrl; o.jsonUrl = v.jsonUrl; o.sizeMb = v.sizeMb; }
        if (v.sampleUrl) o.sampleUrl = v.sampleUrl;
        list.push(o);
    }
    return JSON.stringify({ voices: list });
}

function getModels() { return getVoices(); }

// ---------------------------------------------------------------------------
// synthesize (giọng online): không gọi mạng trong JS, trả link để app tải thẳng
// ---------------------------------------------------------------------------
function synthesize(input) {
    var req = input;
    if (typeof req === "string") { try { req = JSON.parse(req); } catch (e) { req = { text: input }; } }
    req = req || {};
    var text = _cleanText(req.text || req.srtText || "");
    if (!text) return "";
    var speed = _speed(text, Number(req.rate) || 1, Number(req.durationMs) || 0);
    if (text.length > 200) text = text.substring(0, 200);
    return JSON.stringify({
        format: "mp3",
        audioUrl: "https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&ttsspeed=" +
            speed + "&q=" + encodeURIComponent(text)
    });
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

// Google chỉ hỗ trợ ttsspeed <= 1 (chậm lại); câu dài hơn thời lượng phụ đề thì giữ 1
function _speed(text, rate, durationMs) {
    var s = rate > 0 ? rate : 1;
    if (s > 1) s = 1;
    if (s < 0.3) s = 0.3;
    return s.toFixed(2);
}
