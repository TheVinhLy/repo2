// =============================================================================
// Siêu Tầm Phim (https://www.sieutamphim.cloud) - Plugin v2.2.7
// Bản gộp của sieutamphim_plugin.js (ExoPlayer) + sieutamphim_embed_plugin.js (WebView).
//
// Web WordPress: danh sách /tu-khoa/<slug>/, phim /xem-phim/<slug>/,
// tập /xem-phim/<slug>/tap-<số>-<server>-server
// Luồng phát: trang tập -> encodedUrl (base64) -> embed.php -> player-payload (base64 + rot13)
//             -> link player thật. Các loại player gặp trên web:
//   - streamvsmov.com/video/<id>   (server VS) -> master.m3u8, phát bằng ExoPlayer
//   - *.m3u8 / *.mp4               (server KP...) -> ExoPlayer
//   - short.ink / short.icu        (server HX)  -> abyssplayer, bọc iframe, phát bằng WebView
//   - streamc.xyz (NC), vk.com, ok.ru, drive.google.com, vidhold.com, f4scdn.com -> WebView
// Tên miền cũ sieutamphim.art tự chuyển hướng 301 sang .cloud.
// =============================================================================

var PLUGIN_VER = "2.2.7";
var DEBUG_SCREEN = false; // true: hiện log lên màn hình thay cho video (để chụp ảnh gửi dev). Xong thì đặt false.
var DEBUG_DESC = true; // hiện khối [DEBUG] trong phần Nội dung phim
var LOGS = [];
(function () {
    try {
        var orig = console.log;
        console.log = function (s) {
            LOGS.push(String(s));
            try { orig.call(console, s); } catch (e) {}
        };
    } catch (e) {}
})();

var BASE = "https://www.sieutamphim.cloud";
var UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
var MAX_SERVERS = 12; // trang có tối đa khoảng 9 loại server (HX, VS, NC, KP, GR, VH, FS, OK, VK)

function getManifest() {
    return JSON.stringify({
        "id": "sieutamphim",
        "name": "Sưu Tầm Phim v" + PLUGIN_VER,
        "version": PLUGIN_VER,
        "description": "Phim lồng tiếng, thuyết minh, tiếng Việt tại sieutamphim.cloud",
        "author": "TheVinhLy",
        "baseUrl": BASE,
        "iconUrl": BASE + "/wp-content/themes/sieutamphim/assets/logo.png",
        "referrer": BASE + "/",
        "isEnabled": true,
        "isAdult": false,
        "type": "MOVIE",
        "layoutType": "VERTICAL",
        "playerType": "embed",
        "debug": true
    });
}

// =============================================================================
// HOME / CATEGORY / FILTER
// =============================================================================

function getHomeSections() {
    return JSON.stringify([
        { slug: "phim-moi", title: "Phim Mới", type: "Horizontal" },
        { slug: "phim-bo", title: "Phim Bộ", type: "Horizontal" },
        { slug: "phim-le", title: "Phim Lẻ", type: "Horizontal" },
        { slug: "long-tieng", title: "Lồng Tiếng", type: "Horizontal" },
        { slug: "thuyet-minh", title: "Thuyết Minh", type: "Horizontal" },
        { slug: "tieng-viet", title: "Tiếng Việt", type: "Horizontal" },
        { slug: "phu-de", title: "Phụ Đề", type: "Horizontal" }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify([
        { name: "Phim Mới", slug: "phim-moi" },
        { name: "Phim Bộ", slug: "phim-bo" },
        { name: "Phim Lẻ", slug: "phim-le" },
        { name: "Phim Điện Ảnh", slug: "phim-dien-anh" },
        { name: "Lồng Tiếng", slug: "long-tieng" },
        { name: "Thuyết Minh", slug: "thuyet-minh" },
        { name: "Tiếng Việt", slug: "tieng-viet" },
        { name: "Phụ Đề", slug: "phu-de" },
        { name: "Phim Việt Nam", slug: "phim-viet-nam" },
        { name: "Phim Hàn Quốc", slug: "phim-han-quoc" },
        { name: "Phim Trung Quốc", slug: "phim-trung-quoc" },
        { name: "Phim Nhật Bản", slug: "phim-nhat-ban" },
        { name: "Phim Mỹ", slug: "phim-my" }
    ]);
}

function getFilterConfig() {
    return JSON.stringify({});
}

// =============================================================================
// URL
// =============================================================================

function getUrlList(slug, filtersJson) {
    var filters = {};
    try { filters = JSON.parse(filtersJson || "{}"); } catch (e) {}
    var page = parseInt(filters.page || 1, 10) || 1;
    var tag = filters.category || filters.country || filters.year || slug || "phim-moi";
    tag = String(tag).split("|")[0].replace(/^\/+|\/+$/g, "");
    var url = BASE + "/tu-khoa/" + tag + "/";
    if (page > 1) url += "page/" + page + "/";
    return url;
}

function getUrlSearch(keyword, filtersJson) {
    var filters = {};
    try { filters = JSON.parse(filtersJson || "{}"); } catch (e) {}
    var page = parseInt(filters.page || 1, 10) || 1;
    var q = encodeURIComponent(keyword || "");
    if (page > 1) return BASE + "/page/" + page + "/?s=" + q;
    return BASE + "/?s=" + q;
}

// slug phim -> trang phim ; link đầy đủ (id tập) -> giữ nguyên
function getUrlDetail(slug, datasend) {
    if (!slug) return BASE;
    if (/^https?:\/\//i.test(slug)) return slug;
    return BASE + "/xem-phim/" + slug + "/";
}

function getUrlCategories() { return BASE + "/"; }
function getUrlCountries() { return BASE + "/"; }
function getUrlYears() { return BASE + "/"; }

// =============================================================================
// HELPERS
// =============================================================================

function decodeEntities(s) {
    return (s || "")
        .replace(/&#8211;/g, "-").replace(/&#8212;/g, "-")
        .replace(/&#8220;/g, '"').replace(/&#8221;/g, '"')
        .replace(/&#8216;/g, "'").replace(/&#8217;/g, "'")
        .replace(/&#038;/g, "&").replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}

function stripTags(s) {
    return decodeEntities((s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function slugFromUrl(u) {
    var m = (u || "").match(/\/xem-phim\/([^\/?#"']+)/);
    return m ? m[1] : "";
}

function posterOf(slug) {
    return BASE + "/wp-content/themes/sieutamphim/assets/posters/" + slug + ".webp";
}

function b64decode(str) {
    var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    str = String(str || "").replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+\/]/g, "");
    var out = "", bits = 0, val = 0;
    for (var i = 0; i < str.length; i++) {
        val = (val << 6) | chars.indexOf(str.charAt(i));
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            out += String.fromCharCode((val >> bits) & 255);
        }
    }
    return out;
}

function b64encode(str) {
    var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    var out = "";
    for (var i = 0; i < str.length; i += 3) {
        var c1 = str.charCodeAt(i);
        var c2 = i + 1 < str.length ? str.charCodeAt(i + 1) : NaN;
        var c3 = i + 2 < str.length ? str.charCodeAt(i + 2) : NaN;
        out += chars.charAt(c1 >> 2) + chars.charAt(((c1 & 3) << 4) | (isNaN(c2) ? 0 : c2 >> 4));
        out += isNaN(c2) ? "=" : chars.charAt(((c2 & 15) << 2) | (isNaN(c3) ? 0 : c3 >> 6));
        out += isNaN(c3) ? "=" : chars.charAt(c3 & 63);
    }
    return out;
}

function rot13(s) {
    return s.replace(/[a-zA-Z]/g, function (c) {
        var b = c <= "Z" ? 65 : 97;
        return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b);
    });
}

// =============================================================================
// PARSE LIST / SEARCH
// =============================================================================

function parseListResponse(html, apiUrl) {
    try {
        html = html || "";
        var start = html.indexOf('class="list-movies"');
        var area = start >= 0 ? html.substring(start) : html;
        var endIdx = area.indexOf('class="pagination"');
        if (endIdx < 0) endIdx = area.indexOf('sidebar-section');
        if (endIdx > 0) area = area.substring(0, endIdx);
        var chunks = area.split(/<div class="item">/);
        var movies = [], seen = {};
        for (var i = 1; i < chunks.length; i++) {
            var c = chunks[i];
            var hm = c.match(/href="([^"]*\/xem-phim\/[^"]+)"/);
            if (!hm) continue;
            var slug = slugFromUrl(hm[1]);
            if (!slug || seen[slug]) continue;
            seen[slug] = true;

            var title = "";
            var t = c.match(/<h2>([\s\S]*?)<\/h2>/);
            if (t) title = stripTags(t[1]);
            if (!title) { t = c.match(/<img[^>]*alt="([^"]*)"/); if (t) title = decodeEntities(t[1]); }
            if (!title) title = slug;

            var q = "";
            t = c.match(/class="tag-content"[^>]*>([\s\S]*?)<\/div>/);
            if (t) q = stripTags(t[1]);

            // Ưu tiên ảnh thật trong thẻ <img>, không có thì dùng đường dẫn poster theo slug
            var poster = "";
            t = c.match(/<img[^>]*\ssrc="([^"]+\/posters\/[^"]+)"/);
            if (t) poster = decodeEntities(t[1]).replace(/\?v=\d+$/, "");
            if (!poster) poster = posterOf(slug);

            movies.push({ id: slug, title: title, posterUrl: poster, quality: q, slug: slug });
        }

        var cur = 1;
        var cm = html.match(/class="page-numbers current">(\d+)</);
        if (cm) cur = parseInt(cm[1], 10);
        var max = cur;
        var m;
        var re2 = /<a[^>]*class="page-numbers"[^>]*>(\d+)<\/a>/g;
        while ((m = re2.exec(html)) !== null) { var n = parseInt(m[1], 10); if (n > max) max = n; }
        var hasNext = /class="next page-numbers"/.test(html);
        var total = hasNext ? Math.max(max, cur + 1) : max;

        return JSON.stringify({
            items: movies,
            pagination: { currentPage: cur, totalPages: total, totalItems: movies.length, itemsPerPage: movies.length || 24 }
        });
    } catch (e) {
        console.log("parseListResponse error: " + e);
        return JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1, totalItems: 0, itemsPerPage: 0 } });
    }
}

function parseSearchResponse(html, apiUrl) {
    return parseListResponse(html, apiUrl);
}

// =============================================================================
// PARSE DETAIL
// =============================================================================

// Từ trang xem phim: danh sách server + danh sách tập của server đang xem
function parseWatchPage(html) {
    var servers = [], eps = [], m;
    var re = /<a[^>]*href="([^"]*\/tap-[^"]*-server\/?)"[^>]*class="server-dropdown-item[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
    while ((m = re.exec(html)) !== null) {
        var nm = m[2].match(/class="server-item-name"[^>]*>([^<]+)</);
        servers.push({ name: nm ? stripTags(nm[1]) : "Server", href: decodeEntities(m[1]), active: /is-active/.test(m[0]) });
    }
    var re2 = /<a[^>]*href="([^"]*\/tap-[^"]*-server\/?)"[^>]*class="ep-card-item[^"]*"[^>]*>([\s\S]*?)<\/a>/g;
    while ((m = re2.exec(html)) !== null) {
        var en = m[2].match(/class="ep-name"[^>]*>([^<]+)</);
        eps.push({ name: en ? stripTags(en[1]) : "Tập", href: decodeEntities(m[1]) });
    }
    return { servers: servers, episodes: eps };
}

function fetchPage(url) {
    try {
        var r = httpRequest(url, { method: "GET", headers: { "User-Agent": UA, "Referer": BASE + "/" } });
        return (r && r.body) ? r.body : "";
    } catch (e) {
        console.log("fetchPage error: " + e);
        return "";
    }
}

function absUrl(u) {
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    if (u.charAt(0) === "/") return BASE + u;
    return u;
}

function buildEpisodes(list) {
    var out = [], used = {};
    for (var i = 0; i < list.length; i++) {
        var h = list[i].href;
        var sm = h.match(/\/tap-(.*?)-([a-z0-9]+)-server/i);
        var key = sm ? (sm[2] + "-" + sm[1]) : ("ep" + i);
        if (used[key]) key = key + "-" + i; // tránh trùng slug giữa các tập
        used[key] = true;
        out.push({ name: list[i].name || ("Tập " + (i + 1)), slug: key, id: h });
    }
    return out;
}

function parseMovieDetail(html, apiUrl, datasend) {
    var onlyHx = false;
    try {
        html = html || "";
        var slug = slugFromUrl(apiUrl);
        if (!slug) { var cm = html.match(/rel="canonical" href="([^"]+)"/); if (cm) slug = slugFromUrl(cm[1]); }

        var title = "";
        var hm = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
        if (hm) title = stripTags(hm[1]);
        var t;
        if (!title || /CẢNH BÁO|MẠO DANH/i.test(title)) {
            // h1 bị web thay bằng cảnh báo -> lấy tên phim từ og:title
            t = html.match(/<meta property="og:title" content="([^"]+)"/);
            title = t ? decodeEntities(t[1]).replace(/^\s*Xem Phim\s+/i, "").replace(/\s*Mới Nhất.*$/i, "").replace(/\s*[-|–]\s*Siêu Tầm Phim\s*$/i, "").trim() : "";
        }
        if (!title || /CẢNH BÁO|MẠO DANH/i.test(title)) title = slug.replace(/-/g, " ");

        var poster = "";
        t = html.match(/<meta property="og:image" content="([^"]+)"/);
        if (t) poster = decodeEntities(t[1]).replace(/\?v=\d+$/, "");
        if (!poster && slug) poster = posterOf(slug);

        var desc = "";
        t = html.match(/class="description-movie"[^>]*>([\s\S]*?)<\/div>/);
        if (t) desc = t[1].replace(/<\/p>/g, "\n").replace(/<[^>]+>/g, " ");
        desc = decodeEntities(desc).replace(/[ \t]+/g, " ").replace(/\n\s*/g, "\n").trim();

        var status = "";
        t = html.match(/class="badge-status-h1"[^>]*>([^<]+)</);
        if (t) status = stripTags(t[1]);

        var director = "", casts = "", year = "";
        t = desc.match(/Đạo Diễn\s*:\s*([^\n]+)/i); if (t) director = t[1].trim();
        t = desc.match(/Diễn Viên\s*:\s*([^\n]+)/i); if (t) casts = t[1].trim();
        t = desc.match(/Năm Phát Hành\s*:\s*\(?(\d{4})/i); if (t) year = t[1];

        var cats = [], country = "";
        var tre = /<a[^>]*href="[^"]*\/tu-khoa\/([^\/"]+)\/"[^>]*class="tag-name"[^>]*>([^<]*)</g, m;
        while ((m = tre.exec(html)) !== null) {
            var tn = stripTags(m[2]);
            if (/^\d{4}$/.test(tn)) { if (!year) year = tn; continue; }
            if (/^phim-(my|uc|anh|nga|phap|an-do|singapore|thai-lan|viet-nam|dai-loan|han-quoc|nhat-ban|philippines|hong-kong|trung-quoc|tay-ban-nha|khac)$/.test(m[1])) {
                if (!country) country = tn.replace(/^Phim\s+/i, "");
                continue;
            }
            if (cats.length < 8) cats.push(tn);
        }

        // Link xem phim đầu tiên
        var watch = "";
        t = html.match(/class="watch-movie"[^>]*>\s*<a[^>]*href="([^"]+)"/);
        if (t) watch = decodeEntities(t[1]);
        if (!watch) { t = html.match(/href="([^"]*\/xem-phim\/[^"\/]+\/tap-[^"]*-server\/?)"/); if (t) watch = decodeEntities(t[1]); }

        var servers = [];
        if (watch) {
            var wHtml = fetchPage(watch);
            var info = parseWatchPage(wHtml);
            console.log("watch servers=" + info.servers.length + " eps=" + info.episodes.length);
            if (info.servers.length === 0 && info.episodes.length > 0) {
                servers.push({ name: "Server", episodes: buildEpisodes(info.episodes) });
            }
            for (var si = 0; si < info.servers.length && si < MAX_SERVERS; si++) {
                var sv = info.servers[si];
                var list = info.episodes;
                if (!sv.active) {
                    var h2 = fetchPage(sv.href);
                    list = parseWatchPage(h2).episodes;
                }
                if (list.length === 0) list = [{ name: "Xem phim", href: sv.href }];
                var isHx = /(^|[^a-z])hx([^a-z]|$)/i.test(sv.name) || /-hx-server/i.test(sv.href);
                // HX = abyss: mảnh .fd mã hóa, app VaxPlayer không bắt được -> đẩy xuống cuối, ghi chú
                servers.push({ name: isHx ? sv.name + " (web, app chưa hỗ trợ)" : sv.name, episodes: buildEpisodes(list), _hx: isHx });
            }
            var okSv = [], hxSv = [];
            for (var qi = 0; qi < servers.length; qi++) { (servers[qi]._hx ? hxSv : okSv).push(servers[qi]); }
            servers = okSv.concat(hxSv);
            onlyHx = okSv.length === 0 && hxSv.length > 0;
            for (var qj = 0; qj < servers.length; qj++) delete servers[qj]._hx;
            if (servers.length === 0) {
                servers.push({ name: "Server", episodes: [{ name: "Xem phim", slug: "full", id: watch }] });
            }
        }

        if (DEBUG_DESC) {
            // Chạy thử luôn bước lấy link của tập đầu tiên và in kết quả vào phần mô tả phim
            var dbg = "[DEBUG v" + PLUGIN_VER + "]\n";
            try {
                var ep0 = servers.length && servers[0].episodes.length ? servers[0].episodes[0] : null;
                dbg += "watch=" + watch + "\nservers=" + servers.length + " ep0=" + (ep0 ? ep0.id : "none") + "\n";
                if (ep0 && /^https?:/i.test(ep0.id)) {
                    var pg = fetchPage(ep0.id);
                    dbg += "pageLen=" + pg.length + " hasEncodedUrl=" + /encodedUrl/.test(pg) + "\n";
                    LOGS = [];
                    var pr = parseDetailResponseInner(pg, ep0.id, "");
                    dbg += LOGS.join("\n") + "\nRESULT=" + String(pr).substring(0, 400) + "\n";
                }
            } catch (de) { dbg += "probe error: " + de + "\n"; }
            desc = dbg + "\n" + desc;
        }

        return JSON.stringify({
            id: slug,
            playerType: onlyHx ? "embed" : undefined,
            title: title,
            posterUrl: poster,
            backdropUrl: poster,
            description: desc,
            year: year,
            quality: status,
            status: status,
            category: cats.join(", "),
            country: country,
            casts: casts,
            director: director,
            servers: servers
        });
    } catch (e) {
        console.log("parseMovieDetail error: " + e);
        return "{}";
    }
}

// =============================================================================
// STREAM
// =============================================================================

// Bước 1: trang xem tập -> lấy link embed.php (đã mã hóa base64 trong script)
function parseDetailResponseInner(html, apiUrl, datasend) {
    try {
        html = html || "";
        console.log("DETAIL apiUrl=" + apiUrl + " htmlLen=" + html.length + " hasEncodedUrl=" + /encodedUrl/.test(html));
        var page = (apiUrl || "").split("|")[0];
        var headers = { "User-Agent": UA, "Referer": page || (BASE + "/") };

        if (page.indexOf("embed.php") >= 0 || /name="player-payload"/.test(html)) {
            return parseEmbedResponse(html, apiUrl);
        }

        // Host không tải được trang tập (hoặc trả rỗng) -> tự tải lại
        if (!/encodedUrl|player-iframe/.test(html) && /^https?:\/\//i.test(page)) {
            html = fetchPage(page.replace(/\/?$/, "/"));
        }

        var m = html.match(/encodedUrl\s*=\s*"([A-Za-z0-9+\/=_-]+)"/);
        if (m) {
            var path = b64decode(m[1]);
            console.log("embed path=" + path);
            if (path) {
                var u = absUrl(path);
                // embed.php trả 403 nếu thiếu Referer của site -> tự tải kèm Referer rồi giải mã payload
                var eh = { "User-Agent": UA, "Referer": page || (BASE + "/") };
                var eHtml = "";
                try {
                    var er = httpRequest(u, { method: "GET", headers: eh });
                    console.log("embed status=" + (er && er.status) + " len=" + ((er && er.body) ? er.body.length : 0));
                    eHtml = (er && er.body) ? er.body : "";
                } catch (ee) { console.log("embed fetch error: " + ee); }
                if (eHtml && /player-payload|data-payload|<iframe|\.m3u8/.test(eHtml)) {
                    var res = parseEmbedResponse(eHtml, u);
                    if (res && res !== "{}") {
                        // Player cần chạy trong iframe với origin thật của site (data: URL bị chặn sessionStorage,
                        // player.abyssplayer.com tự chuyển hướng khi mở trực tiếp) -> mở nguyên trang tập bằng WebView.
                        var ro = JSON.parse(res);
                        if (ro.isEmbed && /abysscdn\.com/.test(res) && !/^data:/i.test(ro.url || "")) {
                            console.log("WebView mở trang tập (abyss): " + page);
                            return JSON.stringify({ url: page, isEmbed: false, headers: headers, subtitles: [] });
                        }
                        if (ro.isEmbed && /^data:/i.test(ro.url || "") && /^https?:/i.test(page)) {
                            console.log("WebView mở trang tập: " + page);
                            return JSON.stringify({ url: page, isEmbed: true, headers: headers, subtitles: [] });
                        }
                        return res;
                    }
                }
                return JSON.stringify({ url: u, isEmbed: true, headers: eh, subtitles: [] });
            }
        }

        // Dự phòng: iframe có src thật / m3u8 trong trang
        m = html.match(/<iframe[^>]*id="player-iframe"[^>]*\ssrc="(https?:[^"]+)"/);
        if (m) return JSON.stringify({ url: decodeEntities(m[1]), isEmbed: true, headers: headers, subtitles: [] });
        m = html.match(/(https?:\/\/[^"'\\\s<>]+\.m3u8[^"'\\\s<>]*)/);
        if (m) return JSON.stringify({ url: m[1], isEmbed: false, mimeType: "application/x-mpegURL", headers: headers, subtitles: [] });

        console.log("Không tìm thấy player trong trang");
        return "{}";
    } catch (e) {
        console.log("parseDetailResponse error: " + e);
        return "{}";
    }
}

function asciiEsc(t) {
    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/[^\x20-\x7e\n]/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; });
}

function parseDetailResponse(html, apiUrl, datasend) {
    LOGS = [];
    var res = parseDetailResponseInner(html, apiUrl, datasend);
    if (!DEBUG_SCREEN) return res;
    try {
        var txt = "PLUGIN v" + PLUGIN_VER + " DEBUG\n\n" + LOGS.join("\n") + "\n\nRESULT:\n" + String(res).substring(0, 700);
        var page = '<html><body style="margin:0;padding:8px;background:#000;color:#0f0;font:11px monospace;white-space:pre-wrap;word-break:break-all">' + asciiEsc(txt) + '</body></html>';
        return JSON.stringify({ url: "data:text/html;base64," + b64encode(page), isEmbed: true, headers: {}, subtitles: [] });
    } catch (e) {
        return res;
    }
}

// Bước 2: embed.php -> player-payload (base64 -> rot13 -> link player thật)
function parseEmbedResponse(html, sourceUrl) {
    try {
        html = html || "";
        if (/^data:/i.test(sourceUrl || "")) return JSON.stringify({ url: sourceUrl, isEmbed: true, headers: {}, subtitles: [] });
        // App fetch lại chính trang tập (có encodedUrl, không có payload) -> giữ trang này cho WebView
        if (/encodedUrl\s*=/.test(html) && !/name="player-payload"/.test(html) && /^https?:/i.test(sourceUrl || "")) {
            return JSON.stringify({ url: String(sourceUrl).split("|")[0], isEmbed: true, headers: { "User-Agent": UA, "Referer": BASE + "/" }, subtitles: [] });
        }
        var m = html.match(/name="player-payload"\s+content="([^"]+)"/) || html.match(/data-payload="([^"]+)"/);
        var real = "";
        if (m) real = rot13(b64decode(m[1]));

        if (!real) {
            var ifm = html.match(/<iframe[^>]*\ssrc="(https?:[^"]+)"/);
            if (ifm) real = ifm[1];
        }
        if (!real) {
            var m3 = html.match(/(https?:\/\/[^"'\\\s<>]+\.m3u8[^"'\\\s<>]*)/);
            if (m3) real = m3[1];
        }
        if (!real) return "{}";

        // Link VK có "&#038;" -> phải giải mã, nếu không sẽ mất tham số id/hd
        real = decodeEntities(real);
        console.log("player payload -> " + real);

        var headers = { "User-Agent": UA, "Referer": BASE + "/" };

        // Link media trực tiếp (server KP...): ExoPlayer phát luôn
        if (/\.m3u8|\.mp4/i.test(real)) {
            var direct = real.replace(/([?&])autoplay=1$/, "").replace(/\?$/, "");
            return JSON.stringify({ url: direct, isEmbed: false, mimeType: /\.m3u8/i.test(real) ? "application/x-mpegURL" : "video/mp4", headers: headers, subtitles: [] });
        }

        // Player VSmov (streamvsmov.com/video/<id>) -> master.m3u8, phát bằng ExoPlayer.
        // Nếu không lấy được master.m3u8 thì quay về trình phát nhúng (WebView).
        var vm = real.match(/^(https?:\/\/[^\/]+)\/video\/([A-Za-z0-9_-]{20,})/);
        if (vm) {
            var master = vm[1] + "/stream/" + vm[2] + "/master.m3u8";
            var sets = [
                { "User-Agent": UA, "Referer": vm[1] + "/", "Origin": vm[1] },
                { "User-Agent": UA, "Referer": BASE + "/" },
                { "User-Agent": UA }
            ];
            for (var k = 0; k < sets.length; k++) {
                try {
                    var r = httpRequest(master, { method: "GET", headers: sets[k] });
                    console.log("vsmov master headers#" + k + " status=" + (r && r.status));
                    if (r && r.status === 200 && (r.body || "").indexOf("#EXTM3U") >= 0) {
                        return JSON.stringify({ url: master, isEmbed: false, mimeType: "application/x-mpegURL", headers: sets[k], subtitles: [] });
                    }
                } catch (e3) { console.log("vsmov probe error: " + e3); }
            }
            console.log("vsmov: không lấy được master.m3u8, dùng player nhúng");
            return JSON.stringify({ url: real, isEmbed: true, headers: headers, subtitles: [] });
        }

        // short.ink / short.icu -> abyssplayer; bọc trong iframe để tránh bị chuyển hướng
        real = real.replace(/https?:\/\/(short\.ink|short\.icu)\//, "https://abysscdn.com/");
        if (/abyss/i.test(real)) {
            return JSON.stringify({ url: real, isEmbed: false, headers: { "User-Agent": UA, "Referer": sourceUrl && /^https?:/i.test(sourceUrl) ? sourceUrl : BASE + "/" }, subtitles: [] });
        }

        // Các player còn lại (streamc, vk, ok.ru, google drive, vidhold, f4scdn...): WebView
        return JSON.stringify({ url: real, isEmbed: true, headers: headers, subtitles: [] });
    } catch (e) {
        console.log("parseEmbedResponse error: " + e);
        return "{}";
    }
}

// =============================================================================
// THỂ LOẠI / QUỐC GIA / NĂM (theo menu trên web)
// =============================================================================

function parseCategoriesResponse(html) {
    return JSON.stringify([
        { name: "Phim Bộ", slug: "phim-bo" },
        { name: "Phim Lẻ", slug: "phim-le" },
        { name: "Phim Mới", slug: "phim-moi" },
        { name: "Phim Điện Ảnh", slug: "phim-dien-anh" },
        { name: "Lồng Tiếng", slug: "long-tieng" },
        { name: "Thuyết Minh", slug: "thuyet-minh" },
        { name: "Tiếng Việt", slug: "tieng-viet" },
        { name: "Phụ Đề", slug: "phu-de" },
        { name: "Series", slug: "series" },
        { name: "Movie", slug: "movie" },
        { name: "Bản Quyền", slug: "ban-quyen" },
        { name: "VietSub", slug: "vietsub" },
        { name: "VietDub", slug: "vietdub" },
        { name: "Voice-Over", slug: "voice-over" },
        { name: "Subtitle", slug: "subtitle" },
        { name: "Dubbing", slug: "dubbing" },
        { name: "ADR", slug: "adr" },
        { name: "Remux", slug: "remux" },
        { name: "Record", slug: "record" }
    ]);
}

function parseCountriesResponse(html) {
    return JSON.stringify([
        { name: "Phim Mỹ", slug: "phim-my" },
        { name: "Phim Úc", slug: "phim-uc" },
        { name: "Phim Anh", slug: "phim-anh" },
        { name: "Phim Nga", slug: "phim-nga" },
        { name: "Phim Pháp", slug: "phim-phap" },
        { name: "Phim Ấn Độ", slug: "phim-an-do" },
        { name: "Phim Singapore", slug: "phim-singapore" },
        { name: "Phim Thái Lan", slug: "phim-thai-lan" },
        { name: "Phim Việt Nam", slug: "phim-viet-nam" },
        { name: "Phim Đài Loan", slug: "phim-dai-loan" },
        { name: "Phim Hàn Quốc", slug: "phim-han-quoc" },
        { name: "Phim Nhật Bản", slug: "phim-nhat-ban" },
        { name: "Phim Philippines", slug: "phim-philippines" },
        { name: "Phim Hồng Kông", slug: "phim-hong-kong" },
        { name: "Phim Trung Quốc", slug: "phim-trung-quoc" },
        { name: "Phim Tây Ban Nha", slug: "phim-tay-ban-nha" },
        { name: "Phim Khác", slug: "phim-khac" }
    ]);
}

// Lấy danh sách năm có thật trên web (link /tu-khoa/<năm>/), không có thì dùng dải mặc định
function parseYearsResponse(html) {
    var found = {}, list = [], m;
    var re = /\/tu-khoa\/((?:19|20)\d{2})\//g;
    while ((m = re.exec(html || "")) !== null) {
        if (!found[m[1]]) { found[m[1]] = true; list.push(m[1]); }
    }
    if (list.length === 0) {
        for (var y = 2026; y >= 2011; y--) list.push(String(y));
    }
    list.sort(function (a, b) { return parseInt(b, 10) - parseInt(a, 10); });
    var out = [];
    for (var i = 0; i < list.length; i++) out.push({ name: list[i], slug: list[i] });
    return JSON.stringify(out);
}
