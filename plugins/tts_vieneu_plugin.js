// =============================================================================
// TTS VieNeu - plugin TTS cho VaxPlayer (type TTS)
// Giọng VieNeu-TTS v3 (github.com/pnnbao97/VieNeu-TTS) chạy OFFLINE ngay trên máy
// bằng engine có sẵn trong app (onnx_turbo / onnx_nano):
// - Tải model 1 lần (Turbo ~211MB, Nano ~282MB), sau đó đọc không cần mạng.
// - JS không gọi mạng khi xem phim -> không gây trễ.
// =============================================================================

var RAW = "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/";
var HF_TURBO = "https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo/resolve/main/";
var HF_NANO = "https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Nano/resolve/main/";
var HF_MOSS = "https://huggingface.co/OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano-ONNX/resolve/main/";

// [slug, tên, giới tính, vùng, phong cách] - lấy từ voices_v3_turbo.json / voices_v3_nano.json
var TURBO = [
    ["truc_ly", "Trúc Ly", "female", "Bắc", "Tự nhiên"],
    ["mai_anh", "Mai Anh", "female", "Bắc", "Tin tức"],
    ["ngoc_huyen", "Ngọc Huyền", "female", "Bắc", "Tự nhiên"],
    ["ngoc_linh", "Ngọc Linh", "female", "Bắc", "Kể chuyện"],
    ["doan_trang", "Đoan Trang", "female", "Bắc", "Tự nhiên"],
    ["quynh_anh", "Quỳnh Anh", "female", "Bắc", "Đọc truyện"],
    ["thuy_dung", "Thùy Dung", "female", "Nam", "Tin tức"],
    ["ngoc_tran", "Ngọc Trân", "female", "Trung", "Tự nhiên"],
    ["thuc_doan", "Thục Đoan", "female", "Nam", "Kể chuyện"],
    ["my_duyen", "Mỹ Duyên", "female", "Nam", "Đọc truyện"],
    ["kim_thanh", "Kim Thanh", "female", "Nam", "Đọc truyện"],
    ["adam_bua", "Adam Bựa", "male", "Bắc", "Tự nhiên"],
    ["anh_khoi", "Anh Khôi", "male", "Bắc", "Kể chuyện"],
    ["minh_quan_pro", "Minh Quân", "male", "Bắc", "Tự nhiên"],
    ["thien_tam_duc", "Thiền Tâm Đức", "male", "Bắc", "Kể chuyện"],
    ["minh_duc", "Minh Đức", "male", "Bắc", "Tin tức"],
    ["pham_tuyen", "Phạm Tuyên", "male", "Bắc", "Tự nhiên"],
    ["xuan_vinh", "Xuân Vĩnh", "male", "Bắc", "Tự nhiên"],
    ["thanh_binh", "Thanh Bình", "male", "Bắc", "Kể chuyện"],
    ["manh_dung", "Mạnh Dũng", "male", "Bắc", "Tự nhiên"],
    ["quang_son", "Quang Sơn", "male", "Trung", "Tự nhiên"],
    ["thai_son", "Thái Sơn", "male", "Nam", "Kể chuyện"],
    ["minh_triet", "Minh Triết", "male", "Nam", "Tin tức"],
    ["duc_tri", "Đức Trí", "male", "Nam", "Đọc truyện"],
    ["adam", "Adam", "male", "Nam", "Tự nhiên"]
];
var NANO = [
    ["truc_ly", "Trúc Ly", "female", "Bắc", "Tự nhiên"],
    ["mai_anh", "Mai Anh", "female", "Bắc", "Tin tức"],
    ["xuan_tien", "Xuân Tiên", "female", "Bắc", "Tin tức"],
    ["my_duyen", "Mỹ Duyên", "female", "Bắc", "Đọc truyện"],
    ["ai_han", "Ái Hân", "female", "Nam", "Tin tức"],
    ["minh_quan", "Minh Quân", "male", "Bắc", "Tự nhiên"],
    ["manh_dung", "Mạnh Dũng", "male", "Bắc", "Tự nhiên"],
    ["anh_khoi", "Anh Khôi", "male", "Bắc", "Kể chuyện"],
    ["duc_tri", "Đức Trí", "male", "Bắc", "Đọc truyện"],
    ["huu_quan", "Hữu Quân", "male", "Bắc", "Tin tức"],
    ["adam", "Adam", "male", "Nam", "Tự nhiên"]
];

// Model dùng chung, app tải vào models/vieneu_turbo và models/vieneu_nano
// [url, fileName, MB]
var TURBO_FILES = [
    [HF_TURBO + "onnx_int8/vieneu_prefill.onnx", "vieneu_prefill.onnx", 1.1],
    [HF_TURBO + "onnx_int8/vieneu_decode_step.onnx", "vieneu_decode_step.onnx", 1.1],
    [HF_TURBO + "onnx_int8/vieneu_acoustic_cached.onnx", "vieneu_acoustic_cached.onnx", 7.2],
    [HF_TURBO + "onnx_int8/vieneu_backbone_shared.data", "vieneu_backbone_shared.data", 103.9],
    [HF_TURBO + "onnx_int8/vieneu_v3_heads.npz", "vieneu_v3_heads.npz", 52.2],
    [HF_TURBO + "onnx_int8/tokenizer.json", "tokenizer.json", 0.02],
    [HF_TURBO + "onnx_int8/config.json", "config.json", 0.002],
    [HF_MOSS + "moss_audio_tokenizer_decode_full.onnx", "moss_audio_tokenizer_decode_full.onnx", 0.7],
    [HF_MOSS + "moss_audio_tokenizer_decode_step.onnx", "moss_audio_tokenizer_decode_step.onnx", 0.35],
    [HF_MOSS + "moss_audio_tokenizer_decode_shared.data", "moss_audio_tokenizer_decode_shared.data", 44.2],
    [HF_MOSS + "codec_browser_onnx_meta.json", "codec_browser_onnx_meta.json", 0.017]
];
var NANO_FILES = [
    [HF_NANO + "text_encoder.onnx", "text_encoder.onnx", 26.5],
    [HF_NANO + "duration_predictor.onnx", "duration_predictor.onnx", 0.73],
    [HF_NANO + "vector_estimator.onnx", "vector_estimator.onnx", 155.1],
    [HF_NANO + "codec_decoder.onnx", "codec_decoder.onnx", 99.3]
];

function getManifest() {
    return JSON.stringify({
        id: "tts_vieneu_onnx",
        name: "TTS VieNeu Offline",
        version: "1.1.0",
        baseUrl: "https://huggingface.co/pnnbao-ump",
        iconUrl: RAW + "tts_vieneu.ico",
        isEnabled: true,
        isAdult: false,
        type: "TTS",
        layoutType: "VERTICAL",
        playerType: "exoplayer"
    });
}

function _bundle(files) {
    var out = [];
    for (var i = 0; i < files.length; i++) {
        var f = files[i];
        out.push({
            url: f[0], fileName: f[1],
            weight: Math.max(1, Math.round(f[2])),
            minBytes: Math.max(500, Math.floor(f[2] * 1048576 * 0.9))
        });
    }
    return out;
}

function _voice(v, kind) {
    var turbo = kind === "turbo";
    var gioi = v[2] === "female" ? "Nữ" : "Nam";
    return {
        id: kind + "_" + v[0],
        displayName: v[1] + " (" + gioi + " " + v[3] + (turbo ? " - Turbo)" : " - Nano)"),
        name: v[1],
        gender: v[2],
        category: turbo ? "Turbo" : "Nano",
        description: gioi + " · " + v[3] + " · " + v[4] + (turbo ? " · 48kHz, tải 1 lần ~211MB" : " · tải 1 lần ~282MB"),
        engineType: turbo ? "onnx_turbo" : "onnx_nano",
        onnxUrl: turbo ? HF_TURBO + "gguf/voices/" + v[0] + "/speaker.emb.txt" : HF_NANO + "vector_estimator.onnx",
        jsonUrl: "",
        sizeMb: turbo ? 210.5 : 281.5,
        isSubtitleToVoice: false,
        isPro: false
    };
}

function getVoices() {
    var list = [], i;
    for (i = 0; i < TURBO.length; i++) list.push(_voice(TURBO[i], "turbo"));
    for (i = 0; i < NANO.length; i++) list.push(_voice(NANO[i], "nano"));
    return JSON.stringify({
        bundles: { onnx_turbo: _bundle(TURBO_FILES), onnx_nano: _bundle(NANO_FILES) },
        voices: list
    });
}

function getModels() { return getVoices(); }

// Giọng offline do app tự đọc bằng engine ONNX, không đi qua JS
function synthesize(input) { return ""; }
