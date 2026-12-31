// =============================================================================
// Bắp Phim Plugin
// Nguồn: https://bapphim.com (giao diện React, dữ liệu lấy từ API /api/cobe/...)
// - Trang chủ: /api/cobe/home (có cache ở edge, không bị giới hạn tần suất)
// - Danh sách/tìm kiếm: /api/cobe/catalog (giới hạn ~3 request/giây, quá sẽ trả Forbidden)
// - Chi tiết: /api/cobe/movie/<slug>
// - Server kiểu "cobe" (Bắp 4K, Bắp #1...) lấy link qua /api/cobe/stream/<episodeId>
// =============================================================================

var SITE = "https://bapphim.com";
var API = SITE + "/api/cobe";
var UA = "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
var PAGE_SIZE = 24;

// Mục trang chủ lấy từ /home. Trang 2 trở đi chuyển sang catalog nếu có tham số tương ứng.
var HOME_KEYS = {
    newStreams: { title: "Server Mới" },
    latestSingle: { title: "Phim Lẻ Mới", q: "type=movie" },
    latestSeries: { title: "Phim Bộ Mới", q: "type=series" },
    cinemaMovies: { title: "Chiếu Rạp", q: "genres=25" },
    vietnamCinema: { title: "Chiếu Rạp Việt Nam" },
    movies4K: { title: "Phim 4K" },
    latestKorea: { title: "Hàn Quốc", q: "countries=3" },
    topHotWeek: { title: "Hot Trong Tuần" },
    topSeriesWeek: { title: "Phim Bộ Hot Tuần" },
    topImdb: { title: "Top IMDb" },
    latestAnime: { title: "Hoạt Hình", q: "genres=24" }
};

// =============================================================================
// NHÓM 1: CẤU HÌNH
// =============================================================================

function getManifest() {
    return JSON.stringify({
        "id": "bapphim",
        "name": "Bắp Phim",
        "version": "1.0.1",
        "baseUrl": SITE,
        "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/bapphim.ico",
        "isEnabled": true,
        "isAdult": false,
        "type": "MOVIE",
        "layoutType": "VERTICAL",
        "playerType": "auto"
    });
}

function getHomeSections() {
    var order = ["newStreams", "latestSingle", "latestSeries", "cinemaMovies", "vietnamCinema",
        "movies4K", "latestKorea", "topHotWeek", "topSeriesWeek", "topImdb", "latestAnime"];
    return JSON.stringify(order.map(function (k) {
        return { slug: "home/" + k, title: HOME_KEYS[k].title, type: "Horizontal", path: "" };
    }));
}

function getPrimaryCategories() {
    return JSON.stringify([
        { name: "Phim Mới", slug: "catalog/" },
        { name: "Phim Lẻ", slug: "catalog/type=movie" },
        { name: "Phim Bộ", slug: "catalog/type=series" },
        { name: "Xem Nhiều", slug: "catalog/sort=view_total" },
        { name: "Chiếu Rạp", slug: "catalog/genres=25" },
        { name: "Hoạt Hình", slug: "catalog/genres=24" },
        { name: "Hành Động", slug: "catalog/genres=5" },
        { name: "Tình Cảm", slug: "catalog/genres=14" },
        { name: "Hài Hước", slug: "catalog/genres=2" },
        { name: "Kinh Dị", slug: "catalog/genres=8" },
        { name: "Viễn Tưởng", slug: "catalog/genres=43" },
        { name: "Cổ Trang", slug: "catalog/genres=11" },
        { name: "Võ Thuật", slug: "catalog/genres=12" },
        { name: "Hình Sự", slug: "catalog/genres=7" },
        { name: "Tâm Lý", slug: "catalog/genres=16" },
        { name: "Phiêu Lưu", slug: "catalog/genres=45" },
        { name: "Bí Ẩn", slug: "catalog/genres=42" },
        { name: "Gia Đình", slug: "catalog/genres=4" },
        { name: "Chiến Tranh", slug: "catalog/genres=20" },
        { name: "Hàn Quốc", slug: "catalog/countries=3" },
        { name: "Trung Quốc", slug: "catalog/countries=1" },
        { name: "Âu Mỹ", slug: "catalog/countries=2" },
        { name: "Nhật Bản", slug: "catalog/countries=8" },
        { name: "Thái Lan", slug: "catalog/countries=9" },
        { name: "Hồng Kông", slug: "catalog/countries=13" },
        { name: "Anh", slug: "catalog/countries=10" }
    ]);
}

function getFilterConfig() {
    return JSON.stringify({ sort: [], category: [] });
}

// =============================================================================
// NHÓM 2: SINH URL
// =============================================================================

function catalogUrl(q, page) {
    return API + "/catalog?" + (q ? q + "&" : "") + "page=" + page + "&limit=" + PAGE_SIZE;
}

function getUrlList(slug, filtersJson) {
    var page = JSON.parse(filtersJson || "{}").page || 1;
    slug = String(slug || "catalog/").split("|")[0].replace(/^\/+/, "");
    if (slug.indexOf("home/") === 0) {
        var key = slug.substring(5);
        var cfg = HOME_KEYS[key] || {};
        // Mục có bộ lọc: lấy từ catalog (ổn định), vì /home đôi khi trả mảng rỗng
        if (cfg.q) return catalogUrl(cfg.q, page);
        // Trang > 1 mà không có catalog tương ứng: thêm "&end=1" để parser trả rỗng
        return API + "/home?s=" + key + (page > 1 ? "&end=1" : "");
    }
    if (slug.indexOf("catalog/") === 0) return catalogUrl(slug.substring(8), page);
    return catalogUrl("", page);
}

function getUrlSearch(keyword, filtersJson) {
    var page = JSON.parse(filtersJson || "{}").page || 1;
    return catalogUrl("keyword=" + encodeURIComponent(keyword), page);
}

function getUrlDetail(slug) {
    slug = String(slug || "");
    if (/^https?:\/\//i.test(slug)) return slug;
    return API + "/movie/" + encodeURIComponent(slug);
}

function getUrlCategories() { return ""; }
function getUrlCountries() { return ""; }
function getUrlYears() { return ""; }

// =============================================================================
// NHÓM 3: PARSER
// =============================================================================

function stripHtml(s) {
    return String(s || "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;/g, "'")
        .trim();
}

// Ảnh TMDB bản "original" rất nặng, đổi sang cỡ nhỏ hơn cho danh sách
function img(u, size) {
    u = String(u || "");
    if (!u) return "";
    if (u.indexOf("//") === 0) u = "https:" + u;
    if (u.charAt(0) === "/") u = SITE + u;
    return u.replace(/image\.tmdb\.org\/t\/p\/original\//, "image.tmdb.org/t/p/" + (size || "w342") + "/");
}

function emptyList() {
    return JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
}

function toItem(m) {
    var rating = m.imdb && m.imdb.vote_average ? m.imdb.vote_average : (m.tmdb && m.tmdb.vote_average) || 0;
    return {
        id: m.slug,
        title: m.name || m.origin_name || m.slug,
        posterUrl: img(m.poster_url || m.thumb_url),
        backdropUrl: img(m.thumb_url || m.poster_url, "w780"),
        description: m.origin_name || "",
        year: parseInt(m.year, 10) || 0,
        quality: m.quality || "HD",
        episode_current: m.episode_current || "",
        lang: m.lang || "",
        rating: rating
    };
}

function parseListResponse(html, url) {
    try {
        var json = typeof html === "string" ? JSON.parse(html) : html;
        if (!json) return emptyList();
        url = String(url || "");
        var list, cur = 1, total = 1;

        var dm = url.match(/\/home\?s=([A-Za-z0-9]+)(&end=1)?/);
        if (dm) {
            if (dm[2]) return emptyList();
            list = json[dm[1]] || [];
            var cfg = HOME_KEYS[dm[1]] || {};
            total = cfg.q && list.length ? 2 : 1;
        } else {
            list = json.items || [];
            cur = json.page || 1;
            total = json.totalPages || (json.hasMore ? cur + 1 : cur);
            if (json.hasMore && total <= cur) total = cur + 1;
        }

        var items = [], seen = {};
        for (var i = 0; i < list.length; i++) {
            var m = list[i];
            if (!m || !m.slug || seen[m.slug]) continue;
            seen[m.slug] = 1;
            items.push(toItem(m));
        }
        return JSON.stringify({
            items: items,
            pagination: { currentPage: cur, totalPages: total, itemsPerPage: PAGE_SIZE }
        });
    } catch (e) {
        return emptyList();
    }
}

function parseSearchResponse(html, url) {
    return parseListResponse(html, url);
}

function parseMovieDetail(html, url) {
    try {
        var json = typeof html === "string" ? JSON.parse(html) : html;
        var m = json && json.movie;
        if (!m) return JSON.stringify({});

        var servers = [];
        var svs = m.servers || [];
        for (var i = 0; i < svs.length; i++) {
            var sv = svs[i];
            var eps = sv.episodes || [];
            var episodes = [];
            for (var j = 0; j < eps.length; j++) {
                var e = eps[j];
                var id = "";
                if (sv.kind === "cobe" && e.id) id = API + "/stream/" + e.id;
                else if (e.link_m3u8) id = e.link_m3u8;
                else if (e.link_embed) id = e.link_embed;
                else if (e.id) id = API + "/stream/" + e.id;
                if (!id) continue;
                episodes.push({
                    id: id,
                    name: e.name || ("Tập " + (j + 1)),
                    slug: (e.slug || ("tap-" + (j + 1))) + (e.seasonNumber > 1 ? "-s" + e.seasonNumber : "")
                });
            }
            if (episodes.length) servers.push({ name: sv.serverName || ("Server " + (i + 1)), episodes: episodes });
        }

        var rating = (m.imdb && m.imdb.vote_average) || (m.tmdb && m.tmdb.vote_average) || 0;
        var actors = m.actor || [];
        if (!actors.length && m.cast) actors = m.cast.map(function (c) { return c.name; });

        return JSON.stringify({
            id: m.slug,
            title: m.name,
            posterUrl: img(m.poster_url || m.thumb_url, "w500"),
            backdropUrl: img(m.thumb_url || m.poster_url, "w1280"),
            description: stripHtml(m.content),
            servers: servers,
            quality: m.quality || "",
            year: parseInt(m.year, 10) || 0,
            rating: rating,
            status: m.episode_current || "",
            duration: m.time || "",
            casts: actors.join(", "),
            director: Array.isArray(m.director) ? m.director.join(", ") : (m.director || ""),
            category: (m.category || []).join(", "),
            country: (m.country || []).join(", ")
        });
    } catch (e) {
        return JSON.stringify({});
    }
}

function findMedia(html) {
    var m = String(html || "").replace(/\\\//g, "/").match(/(https?:\/\/[^"'\\\s<>]+\.(?:m3u8|mp4)[^"'\\\s<>]*)/);
    return m ? m[1] : "";
}

function embedHeaders(link) {
    var o = String(link).match(/^(https?:\/\/[^\/]+)/);
    var h = { "User-Agent": UA, "Referer": SITE + "/" };
    if (/streamc/i.test(link)) h.Referer = "https://embed.streamc.xyz/";
    else if (o) h.Referer = o[1] + "/";
    return h;
}

function parseDetailResponse(html, url) {
    try {
        url = String(url || "").split("|")[0];
        html = String(html || "");

        // Link .m3u8/.mp4 trực tiếp
        if (/\.(m3u8|mp4)(\?|$)/i.test(url)) {
            return JSON.stringify({ url: url, isEmbed: false, headers: { "User-Agent": UA }, subtitles: [] });
        }

        // Server "cobe": /api/cobe/stream/<id> trả JSON {mode, playUrl, fallbackEmbedUrl, subtitles}
        if (url.indexOf(API + "/stream/") === 0) {
            var s = JSON.parse(html);
            if (!s || !s.ok || !s.playUrl) return "{}";
            var subs = (s.subtitles || []).map(function (x) { return { lang: x.label || "Tiếng Việt", url: x.url }; });
            if (s.mode === "hls" || /\.m3u8|\.mp4/i.test(s.playUrl)) {
                return JSON.stringify({ url: s.playUrl, isEmbed: false, headers: { "User-Agent": UA }, subtitles: subs });
            }
            return JSON.stringify({ url: s.playUrl, isEmbed: true, headers: embedHeaders(s.playUrl), subtitles: subs });
        }

        // Link embed: tìm m3u8 trong trang, không có thì để App mở embed
        var media = findMedia(html);
        if (media) return JSON.stringify({ url: media, isEmbed: false, headers: embedHeaders(url), subtitles: [] });
        return JSON.stringify({ url: url, isEmbed: true, headers: embedHeaders(url), subtitles: [] });
    } catch (e) {
        return "{}";
    }
}

function parseEmbedResponse(html, sourceUrl) {
    var media = findMedia(html);
    if (!media) return JSON.stringify({ url: "", isEmbed: false });
    return JSON.stringify({ url: media, isEmbed: false, headers: embedHeaders(sourceUrl || "") });
}

function parseCategoriesResponse(html) { return "[]"; }
function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }
