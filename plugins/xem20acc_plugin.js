// =============================================================================
// Xem20 Tài Khoản Plugin
// Nguồn: https://xem20.net (Laravel, phim lưu trên FShare/downfshare)
// Cách hoạt động:
//   1. Dùng cookie đăng nhập có sẵn trong App (getCookie) nếu có.
//   2. Nếu chưa đăng nhập, điền XEM20_USER / XEM20_PASS bên dưới (chỉ trên máy bạn, đừng đẩy lên repo công khai).
//   3. Trang "Xem ngay" (/xem-phim/<slug>?file=ID) nhúng sẵn JSON cd-watch-payload
//      chứa play_url trực tiếp + phụ đề, nên không cần bước "Lấy vé tải".
// ⚠️ Nếu đẩy file này lên repo công khai, mọi người đều thấy tài khoản bên dưới.
// =============================================================================

var BASE = "https://xem20.net";
var UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36";

// ---- Tài khoản đăng nhập (sửa tại đây) ----
var XEM20_USER = "";
var XEM20_PASS = "";

// =============================================================================
// NHÓM 1: CẤU HÌNH
// =============================================================================

function getManifest() {
    return JSON.stringify({
        "id": "xem20acc",
        "name": "Xem20 Tài Khoản",
        "version": "1.0.1",
        "baseUrl": BASE,
        "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/xem20acc.ico",
        "info": "Nguồn phim Xem20 (FShare), cần tài khoản xem20.net. Plugin tự đăng nhập bằng tài khoản khai báo trong file.",
        "isEnabled": true,
        "isAdult": false,
        "type": "MOVIE",
        "layoutType": "VERTICAL",
        "playerType": "exoplayer",
        "referrer": BASE + "/",
        "imageReferer": BASE + "/"
    });
}

function getHomeSections() {
    return JSON.stringify([
        { slug: "moi-cap-nhat", title: "Mới Cập Nhật", type: "Horizontal", path: "" },
        { slug: "danh-sach/phim-le", title: "Phim Lẻ", type: "Horizontal", path: "" },
        { slug: "danh-sach/phim-bo", title: "Phim Bộ", type: "Horizontal", path: "" },
        { slug: "moi-co-ban-tai", title: "Mới Có Bản Tải", type: "Horizontal", path: "" },
        { slug: "tai-nhieu", title: "Tải Nhiều", type: "Horizontal", path: "" }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify([
        { name: "Mới Cập Nhật", slug: "moi-cap-nhat" },
        { name: "Phim Lẻ", slug: "danh-sach/phim-le" },
        { name: "Phim Bộ", slug: "danh-sach/phim-bo" },
        { name: "Hành Động", slug: "the-loai/hanh-dong" },
        { name: "Chính Kịch", slug: "the-loai/chinh-kich" },
        { name: "Chiến Tranh", slug: "the-loai/chien-tranh" },
        { name: "Bí Ẩn", slug: "the-loai/bi-an" },
        { name: "Kinh Dị", slug: "the-loai/kinh-di" },
        { name: "Hình Sự", slug: "the-loai/hinh-su" },
        { name: "Phiêu Lưu", slug: "the-loai/phieu-luu" },
        { name: "Hoạt Hình", slug: "the-loai/hoat-hinh" },
        { name: "Gia Đình", slug: "the-loai/gia-dinh" },
        { name: "Tài Liệu", slug: "the-loai/tai-lieu" },
        { name: "Lịch Sử", slug: "the-loai/lich-su" },
        { name: "Lãng Mạn", slug: "the-loai/lang-man" },
        { name: "Giả Tưởng", slug: "the-loai/gia-tuong" },
        { name: "Gây Cấn", slug: "the-loai/gay-can" },
        { name: "Hài", slug: "the-loai/hai" },
        { name: "Khoa Học Viễn Tưởng", slug: "the-loai/khoa-hoc-vien-tuong" },
        { name: "Âm Nhạc", slug: "the-loai/am-nhac" }
    ]);
}

function getFilterConfig() {
    return JSON.stringify({ sort: [], category: [] });
}

// =============================================================================
// ĐĂNG NHẬP / COOKIE
// =============================================================================

var _cookieCache = "";
var _cookieExpire = 0;

function _collectCookies(res, jar) {
    if (!res) return jar;
    var list = [];
    if (Array.isArray(res.setCookies)) {
        list = res.setCookies;
    } else if (res.headers) {
        var raw = res.headers["set-cookie"] || res.headers["Set-Cookie"];
        if (raw) list = Array.isArray(raw) ? raw : [raw];
    }
    for (var i = 0; i < list.length; i++) {
        var kv = String(list[i] || "").split(";")[0];
        var eq = kv.indexOf("=");
        if (eq > 0) {
            var k = kv.substring(0, eq).trim();
            var v = kv.substring(eq + 1).trim();
            if (k) jar[k] = v;
        }
    }
    return jar;
}

function _jarToString(jar) {
    var parts = [];
    for (var k in jar) {
        if (jar.hasOwnProperty(k) && jar[k]) parts.push(k + "=" + jar[k]);
    }
    return parts.join("; ");
}

// Trang có nội dung thật (đã đăng nhập) khi không có form đăng nhập
function _isLoggedHtml(html) {
    return !!html && html.length > 500 && html.indexOf('id="cd-login-form"') === -1;
}

function _isCookieLoggedIn(cookie) {
    if (!cookie || cookie.indexOf("session") === -1) return false;
    try {
        var r = httpRequest(BASE + "/profile", {
            method: "GET",
            headers: { "User-Agent": UA, "Cookie": cookie }
        });
        return !!(r && r.body && _isLoggedHtml(r.body));
    } catch (e) { return false; }
}

function _login() {
    if (!XEM20_USER || !XEM20_PASS) return "";
    var jar = {};
    var loginUrl = BASE + "/login";
    var r1 = httpRequest(loginUrl, {
        method: "GET",
        headers: { "User-Agent": UA, "Accept": "text/html,application/xhtml+xml" }
    });
    if (!r1 || !r1.body) return "";
    _collectCookies(r1, jar);
    var tm = r1.body.match(/name="_token"\s+value="([^"]+)"/);
    if (!tm) return "";

    var body = "_token=" + encodeURIComponent(tm[1])
        + "&login=" + encodeURIComponent(XEM20_USER)
        + "&password=" + encodeURIComponent(XEM20_PASS)
        + "&remember=on";
    var r2 = httpRequest(loginUrl, {
        method: "POST",
        headers: {
            "User-Agent": UA,
            "Content-Type": "application/x-www-form-urlencoded",
            "Referer": loginUrl,
            "Origin": BASE,
            "Cookie": _jarToString(jar)
        },
        body: body
    });
    if (!r2) return "";
    _collectCookies(r2, jar);
    var cookie = _jarToString(jar);
    return (cookie.indexOf("session") !== -1) ? cookie : "";
}

function _getCookie() {
    var now = Date.now();
    if (_cookieCache && now < _cookieExpire) return _cookieCache;

    try {
        if (typeof getCookie === "function") {
            var ck = String(getCookie(BASE) || "").trim();
            if (ck && _isCookieLoggedIn(ck)) {
                _cookieCache = ck;
                _cookieExpire = now + 30 * 60 * 1000;
                return ck;
            }
        }
    } catch (e) {}

    var c = _login();
    if (c) {
        _cookieCache = c;
        _cookieExpire = now + 6 * 3600 * 1000;
    }
    return c;
}

// Nếu html App tải về chưa đăng nhập hoặc thiếu nội dung → tải lại kèm cookie
function _ensureHtml(html, url, marker) {
    if (html && html.indexOf('id="cd-login-form"') === -1 && html.indexOf(marker) !== -1) return html;
    var ck = _getCookie();
    if (!ck) {
        try { toast("Xem20: không đăng nhập được, kiểm tra tài khoản trong file plugin."); } catch (e) {}
        return html || "";
    }
    var r = httpRequest(url, {
        method: "GET",
        headers: { "User-Agent": UA, "Cookie": ck, "Referer": BASE + "/" }
    });
    return (r && r.body) ? r.body : (html || "");
}

// =============================================================================
// NHÓM 2: SINH URL
// =============================================================================

function getUrlList(slug, filtersJson) {
    var page = 1;
    try { page = JSON.parse(filtersJson || "{}").page || 1; } catch (e) {}
    slug = String(slug || "moi-cap-nhat").split("|")[0].replace(/^\/+|\/+$/g, "");
    if (slug === "moi-cap-nhat") return BASE + "/loc-phim?sort=download_updated&page=" + page;
    if (slug === "moi-co-ban-tai") return BASE + "/loc-phim?sort=download_created&page=" + page;
    if (slug === "tai-nhieu") return BASE + "/loc-phim?sort=download_total&page=" + page;
    if (slug.indexOf("danh-sach/") === 0 || slug.indexOf("the-loai/") === 0) {
        return BASE + "/" + slug + "?page=" + page;
    }
    return BASE + "/loc-phim?sort=download_updated&page=" + page;
}

function getUrlSearch(keyword, filtersJson) {
    var page = 1;
    try { page = JSON.parse(filtersJson || "{}").page || 1; } catch (e) {}
    return BASE + "/tim-kiem?keyword=" + encodeURIComponent(keyword) + "&page=" + page;
}

function getUrlDetail(slug, datasend) {
    slug = String(slug || "").split("|")[0];
    if (/^https?:\/\//i.test(slug)) return slug;
    return BASE + "/" + slug.replace(/^\/+/, "");
}

function getUrlCategories() { return ""; }
function getUrlCountries() { return ""; }
function getUrlYears() { return ""; }

// =============================================================================
// NHÓM 3: PARSER
// =============================================================================

function decodeHtml(s) {
    return String(s || "")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&nbsp;/g, " ");
}

function textOf(s) {
    return decodeHtml(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function emptyList() {
    return JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
}

function parseListResponse(html, url) {
    try {
        html = _ensureHtml(html, url, "cd-card");
        if (!html) return emptyList();

        var items = [];
        var seen = {};
        var parts = html.split('<a class="cd-card');
        for (var i = 1; i < parts.length; i++) {
            var blk = parts[i];
            var end = blk.indexOf("</a>");
            if (end > 0) blk = blk.substring(0, end);

            var hm = blk.match(/href="([^"]+)"/);
            if (!hm) continue;
            var href = decodeHtml(hm[1]);
            var slug = href.replace(BASE, "").replace(/^\/+|\/+$/g, "");
            if (!slug || seen[slug]) continue;
            seen[slug] = true;

            var tm = blk.match(/class="[^"]*cd-card__title[^"]*"[^>]*>([\s\S]*?)<\//);
            var am = blk.match(/<img[^>]*\salt="([^"]*)"/);
            var title = textOf(tm ? tm[1] : "") || decodeHtml(am ? am[1] : "") || slug;
            var im = blk.match(/<img[^>]*\s(?:src|data-src)="([^"]+)"/);
            var poster = im ? decodeHtml(im[1]) : "";

            var q = blk.match(/cd-poster-badge--top-left[^>]*>([\s\S]*?)<\/span>/);
            var l = blk.match(/cd-poster-badge--top-right[^>]*>([\s\S]*?)<\/span>/);
            var b = blk.match(/cd-poster-badge--bottom-left[^>]*>([\s\S]*?)<\/span>/);

            items.push({
                id: slug,
                title: title,
                posterUrl: poster,
                backdropUrl: poster,
                quality: textOf(q ? q[1] : ""),
                lang: textOf(l ? l[1] : ""),
                episode_current: textOf(b ? b[1] : "")
            });
        }

        var cur = 1;
        var cm = String(url || "").match(/[?&]page=(\d+)/);
        if (cm) cur = parseInt(cm[1], 10);
        var total = cur;
        var re = /[?&;]page=(\d+)/g, m;
        while ((m = re.exec(html)) !== null) {
            var n = parseInt(m[1], 10);
            if (n > total) total = n;
        }

        return JSON.stringify({
            items: items,
            pagination: { currentPage: cur, totalPages: total }
        });
    } catch (e) {
        return emptyList();
    }
}

function parseSearchResponse(html, url) {
    return parseListResponse(html, url);
}

function _findMovieLd(html) {
    var re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, m;
    while ((m = re.exec(html)) !== null) {
        try {
            var d = JSON.parse(m[1]);
            var nodes = Array.isArray(d["@graph"]) ? d["@graph"] : [d];
            for (var i = 0; i < nodes.length; i++) {
                var t = nodes[i]["@type"];
                if (t === "Movie" || t === "TVSeries" || (Array.isArray(t) && (t.indexOf("Movie") !== -1 || t.indexOf("TVSeries") !== -1))) {
                    return nodes[i];
                }
            }
        } catch (e) {}
    }
    return null;
}

function _names(arr, max) {
    if (!arr) return "";
    if (!Array.isArray(arr)) arr = [arr];
    var out = [];
    for (var i = 0; i < arr.length && out.length < max; i++) {
        var n = typeof arr[i] === "string" ? arr[i] : (arr[i] && arr[i].name);
        if (n) out.push(n);
    }
    return out.join(", ");
}

function _parseReleases(block) {
    var eps = [];
    var parts = block.split('<article class="cd-release"');
    for (var i = 1; i < parts.length; i++) {
        var p = parts[i];
        var nm = p.match(/class="cd-release__name"[^>]*>([\s\S]*?)<\/p>/);
        var wm = p.match(/href="(https?:\/\/[^"]*\/xem-phim\/[^"]+)"/);
        if (!nm || !wm) continue;
        var name = textOf(nm[1]);
        var watch = decodeHtml(wm[1]);
        var fm = watch.match(/[?&]file=(\d+)/);
        eps.push({
            id: watch,
            name: name.length > 70 ? name.substring(0, 67) + "..." : name,
            slug: fm ? "f" + fm[1] : "e" + eps.length
        });
    }
    return eps;
}

function parseMovieDetail(html, url, datasend) {
    try {
        var pageUrl = /^https?:\/\//i.test(url || "") ? url : BASE + "/" + String(url || "").replace(/^\/+/, "");
        html = _ensureHtml(html, pageUrl, "cd-release");
        if (!html) return JSON.stringify({});

        var tm = html.match(/<h1[^>]*class="[^"]*cd-title[^"]*"[^>]*>([\s\S]*?)<\/h1>/);
        var om = html.match(/class="cd-download-hero__origin"[^>]*>([\s\S]*?)<\/p>/);
        var sm = html.match(/class="cd-download-hero__summary"[^>]*>([\s\S]*?)<\/p>/);
        var pm = html.match(/class="cd-download-hero__poster"[\s\S]*?<img[^>]*\ssrc="([^"]+)"/);
        var bm = html.match(/<img[^>]*class="cd-download-hero__backdrop"[^>]*\ssrc="([^"]+)"/)
              || html.match(/<img[^>]*\ssrc="([^"]+)"[^>]*class="cd-download-hero__backdrop"/);
        var og = html.match(/<meta property="og:image" content="([^"]+)"/);
        var desc = html.match(/<meta name="description" content="([^"]*)"/);

        var title = textOf(tm ? tm[1] : "") || textOf(om ? om[1] : "") || "Phim";
        var poster = pm ? decodeHtml(pm[1]) : (og ? decodeHtml(og[1]) : "");
        var backdrop = bm ? decodeHtml(bm[1]) : poster;
        var description = textOf(sm ? sm[1] : "") || (desc ? decodeHtml(desc[1]) : "");

        var ld = _findMovieLd(html) || {};
        var ym = html.match(/href="[^"]*\/nam\/(\d{4})"/);
        var year = ym ? parseInt(ym[1], 10) : (ld.datePublished ? parseInt(ld.datePublished, 10) : 0);
        var rating = (ld.aggregateRating && ld.aggregateRating.ratingValue) || 0;

        var servers = [];
        var seasons = html.split('<details class="cd-season"');
        if (seasons.length > 1) {
            for (var s = 1; s < seasons.length; s++) {
                var blk = seasons[s];
                var end = blk.indexOf("</details>");
                if (end > 0) blk = blk.substring(0, end);
                var sum = blk.match(/<summary[^>]*>([\s\S]*?)<\/summary>/);
                var sname = textOf(sum ? sum[1] : "").split("·")[0].trim() || ("Mùa " + s);
                var eps = _parseReleases(blk);
                if (eps.length) servers.push({ name: sname, episodes: eps });
            }
        } else {
            var one = _parseReleases(html);
            if (one.length) servers.push({ name: "Bản xem", episodes: one });
        }

        var qm = html.match(/class="cd-release__meta"[^>]*><span>([^<]*)<\/span>/);

        return JSON.stringify({
            id: pageUrl.replace(BASE + "/", ""),
            title: title,
            posterUrl: poster,
            backdropUrl: backdrop,
            description: description,
            servers: servers,
            quality: qm ? textOf(qm[1]) : "",
            year: year || 0,
            rating: rating,
            status: servers.length ? (servers.length > 1 ? servers.length + " mùa" : "") : "Chưa có bản xem",
            duration: "",
            casts: _names(ld.actor, 10),
            director: _names(ld.director, 3),
            category: _names(ld.genre, 10)
        });
    } catch (e) {
        return JSON.stringify({});
    }
}

function _mimeFromExt(ext) {
    ext = String(ext || "").toLowerCase();
    if (ext === "mkv") return "video/x-matroska";
    if (ext === "webm") return "video/webm";
    if (ext === "avi") return "video/x-msvideo";
    if (ext === "m3u8") return "application/x-mpegURL";
    if (ext === "ts") return "video/mp2t";
    return "video/mp4";
}

function parseDetailResponse(html, url) {
    var none = JSON.stringify({ url: "", isEmbed: false });
    try {
        var pageUrl = String(url || "").split("|")[0];
        html = _ensureHtml(html, pageUrl, "cd-watch-payload");

        var pm = html && html.match(/<script type="application\/json" id="cd-watch-payload">([\s\S]*?)<\/script>/);
        if (!pm) return none;
        var payload = JSON.parse(pm[1]);
        var t = payload.initial_ticket;
        if (!t || !t.play_url) {
            try { toast("Xem20: không lấy được link phát (có thể hết lượt hoặc cần xu)."); } catch (e) {}
            return none;
        }

        var mi = t.media_info || {};
        if (mi.upstream_quota_blocked) {
            try { toast("Xem20: nguồn đang bị giới hạn băng thông, thử lại sau hoặc đổi IP."); } catch (e) {}
        }
        var cg = t.coin_gate;
        if (cg && cg.enabled && !cg.already_paid) {
            try { toast("Xem20: tập này cần " + cg.cost_coins + " xu."); } catch (e) {}
        }

        var ext = mi.container_ext || (String(t.file_name || "").match(/\.([a-z0-9]{2,4})$/i) || [])[1] || "";
        var subs = [];
        var st = mi.subtitle_tracks || [];
        for (var i = 0; i < st.length; i++) {
            if (!st[i] || !st[i].vtt_url) continue;
            subs.push({
                lang: st[i].language === "vie" ? "Tiếng Việt" : (st[i].title || st[i].label || ("Sub " + (i + 1))),
                url: st[i].vtt_url
            });
        }

        return JSON.stringify({
            url: t.play_url,
            isEmbed: false,
            mimeType: _mimeFromExt(ext),
            headers: { "User-Agent": UA, "Referer": BASE + "/" },
            subtitles: subs
        });
    } catch (e) {
        return none;
    }
}

function parseEmbedResponse(html, sourceUrl) {
    return JSON.stringify({ url: "", isEmbed: false });
}

function parseCategoriesResponse(html) { return "[]"; }
function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }
