// =============================================================================
// PhimXem4K Plugin
// Nguồn: https://phimxem4k-h3q7.web.zaka.live/ (giao diện SPA, dữ liệu lấy từ API phimapi.com)
// Plugin gọi thẳng API phimapi.com nên không cần parse HTML.
// =============================================================================

var API = "https://phimapi.com";
var IMG = "https://phimimg.com/";
var SITE = "https://phimxem4k-h3q7.web.zaka.live";
var PAGE_SIZE = 24;

// =============================================================================
// NHÓM 1: CẤU HÌNH
// =============================================================================

function getManifest() {
    return JSON.stringify({
        "id": "phimxem4k",
        "name": "PhimXem4K",
        "version": "1.0.0",
        "baseUrl": SITE,
        "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/phimxem4k.ico",
        "isEnabled": true,
        "isAdult": false,
        "type": "MOVIE",
        "layoutType": "VERTICAL",
        "playerType": "auto"
    });
}

function getHomeSections() {
    return JSON.stringify([
        { slug: 'phim-moi-cap-nhat', title: 'Mới Cập Nhật', type: 'Horizontal', path: '' },
        { slug: 'phim-chieu-rap', title: 'Phim Chiếu Rạp', type: 'Horizontal', path: '' },
        { slug: 'phim-le', title: 'Phim Lẻ', type: 'Horizontal', path: '' },
        { slug: 'phim-bo', title: 'Phim Bộ', type: 'Horizontal', path: '' },
        { slug: 'hoat-hinh', title: 'Hoạt Hình', type: 'Horizontal', path: '' },
        { slug: 'quoc-gia/hong-kong', title: 'Hồng Kông (TVB)', type: 'Horizontal', path: '' }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify([
        { name: 'Mới Cập Nhật', slug: 'phim-moi-cap-nhat' },
        { name: 'Phim Bộ', slug: 'phim-bo' },
        { name: 'Phim Lẻ', slug: 'phim-le' },
        { name: 'Chiếu Rạp', slug: 'phim-chieu-rap' },
        { name: 'Hoạt Hình', slug: 'hoat-hinh' },
        { name: 'TV Shows', slug: 'tv-shows' },
        { name: 'Hành Động', slug: 'the-loai/hanh-dong' },
        { name: 'Tình Cảm', slug: 'the-loai/tinh-cam' },
        { name: 'Kinh Dị', slug: 'the-loai/kinh-di' },
        { name: 'Cổ Trang', slug: 'the-loai/co-trang' },
        { name: 'Việt Nam', slug: 'quoc-gia/viet-nam' },
        { name: 'Hồng Kông', slug: 'quoc-gia/hong-kong' },
        { name: 'Hàn Quốc', slug: 'quoc-gia/han-quoc' },
        { name: 'Trung Quốc', slug: 'quoc-gia/trung-quoc' }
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
    slug = String(slug || "phim-moi-cap-nhat").split("|")[0].replace(/^\/+|\/+$/g, "");
    var path;
    if (slug.indexOf("the-loai/") === 0 || slug.indexOf("quoc-gia/") === 0 || slug.indexOf("danh-sach/") === 0) {
        path = slug;
    } else {
        path = "danh-sach/" + slug;
    }
    return API + "/v1/api/" + path + "?page=" + page + "&limit=" + PAGE_SIZE;
}

function getUrlSearch(keyword, filtersJson) {
    var page = JSON.parse(filtersJson || "{}").page || 1;
    return API + "/v1/api/tim-kiem?keyword=" + encodeURIComponent(keyword) + "&page=" + page + "&limit=" + PAGE_SIZE;
}

function getUrlDetail(slug) {
    slug = String(slug || "");
    // Link phát trực tiếp thì để App tự xử lý
    if (/^https?:\/\//i.test(slug)) return slug;
    return API + "/phim/" + encodeURIComponent(slug);
}

function getUrlCategories() { return API + "/v1/api/the-loai"; }
function getUrlCountries() { return API + "/v1/api/quoc-gia"; }
function getUrlYears() { return ""; }

// =============================================================================
// NHÓM 3: PARSER
// =============================================================================

function fullImg(u) {
    if (!u) return "";
    return /^https?:\/\//i.test(u) ? u : IMG + String(u).replace(/^\//, "");
}

function stripHtml(s) {
    return String(s || "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
}

function emptyList() {
    return JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
}

function parseListResponse(html, url) {
    try {
        var json = typeof html === "string" ? JSON.parse(html) : html;
        var data = json && json.data;
        if (!data || !data.items) return emptyList();

        var items = [];
        for (var i = 0; i < data.items.length; i++) {
            var m = data.items[i];
            if (!m || !m.slug) continue;
            items.push({
                id: m.slug,
                title: m.name || m.origin_name || m.slug,
                posterUrl: fullImg(m.poster_url || m.thumb_url),
                backdropUrl: fullImg(m.thumb_url || m.poster_url),
                description: m.origin_name || "",
                year: m.year || 0,
                quality: m.quality || "HD",
                episode_current: m.episode_current || "",
                lang: m.lang || ""
            });
        }

        var p = (data.params && data.params.pagination) || {};
        return JSON.stringify({
            items: items,
            pagination: {
                currentPage: p.currentPage || 1,
                totalPages: p.totalPages || 1,
                totalItems: p.totalItems || items.length,
                itemsPerPage: p.totalItemsPerPage || PAGE_SIZE
            }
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
        var eps = json.episodes || [];
        for (var i = 0; i < eps.length; i++) {
            var sv = eps[i];
            var episodes = [];
            var data = sv.server_data || [];
            for (var j = 0; j < data.length; j++) {
                var e = data[j];
                // Ưu tiên m3u8 để phát bằng ExoPlayer, không có thì dùng link embed
                var link = e.link_m3u8 || e.link_embed || "";
                if (!link) continue;
                episodes.push({
                    id: link,
                    name: e.name || ("Tập " + (j + 1)),
                    slug: e.slug || ("tap-" + (j + 1))
                });
            }
            if (episodes.length) {
                servers.push({ name: sv.server_name || ("Server " + (i + 1)), episodes: episodes });
            }
        }

        var cats = (m.category || []).map(function (c) { return c.name; }).join(", ");
        var rating = (m.tmdb && m.tmdb.vote_average) || (m.imdb && m.imdb.vote_average) || 0;

        return JSON.stringify({
            id: m.slug,
            title: m.name,
            posterUrl: fullImg(m.poster_url || m.thumb_url),
            backdropUrl: fullImg(m.thumb_url || m.poster_url),
            description: stripHtml(m.content),
            servers: servers,
            quality: m.quality || "",
            year: m.year || 0,
            rating: rating,
            status: m.episode_current || m.status || "",
            duration: m.time || "",
            casts: (m.actor || []).join(", "),
            director: (m.director || []).join(", "),
            category: cats
        });
    } catch (e) {
        return JSON.stringify({});
    }
}

function parseDetailResponse(html, url) {
    // episode.id đã là link .m3u8 hoặc link embed nên App chỉ cần phát
    return JSON.stringify({
        url: url || "",
        headers: { "Referer": SITE + "/" },
        subtitles: []
    });
}

function parseEmbedResponse(html, sourceUrl) {
    return JSON.stringify({ url: "", isEmbed: false });
}

function parseCategoriesResponse(html) {
    try {
        var json = typeof html === "string" ? JSON.parse(html) : html;
        var list = (json.data && json.data.items) || [];
        return JSON.stringify(list.map(function (c) {
            return { name: c.name, slug: "the-loai/" + c.slug };
        }));
    } catch (e) { return "[]"; }
}

function parseCountriesResponse(html) {
    try {
        var json = typeof html === "string" ? JSON.parse(html) : html;
        var list = (json.data && json.data.items) || [];
        return JSON.stringify(list.map(function (c) {
            return { name: c.name, slug: "quoc-gia/" + c.slug };
        }));
    } catch (e) { return "[]"; }
}

function parseYearsResponse(html) { return "[]"; }
