// =============================================================================
// VAAPP Plugin: PornTrex (https://www.porntrex.com)
// Author: TheVinhLy | Version: 1.0.0
// =============================================================================

var BASE = "https://www.porntrex.com";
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

function pathToSlug(href) {
    if (!href) return "";
    href = String(href).split("|")[0];
    var m = href.match(/\/video\/(\d+)/i) || href.match(/\/video\/([^"'?#|\s\/]+)/i);
    if (m) return m[1];
    var m2 = href.match(/\/(\d+)\/?/);
    return m2 ? m2[1] : href.replace(BASE, "").replace(/^\/+|\/+$/g, "");
}

function pageFromUrl(url) {
    url = String(url || "").split("|")[0];
    var m = url.match(/\/(\d+)\/?$/) || url.match(/[?&]from_videos=(\d+)/i) || url.match(/[?&]from=(\d+)/i) || url.match(/[?&]page=(\d+)/i);
    return m ? parseInt(m[1], 10) : 1;
}

function buildPagedUrl(base, page) {
    base = String(base).replace(/\/\d+\/?$/, "").replace(/\/$/, "");
    if (page > 1) {
        if (base.indexOf("?") !== -1) {
            return base + "&from_videos=" + page;
        }
        return base + "/" + page + "/";
    }
    return base + "/";
}

function extractTagLinks(sectionHtml, pathPrefix) {
    var out = [];
    var seen = {};
    var re = new RegExp('<a[^>]+href="(https?:\\/\\/www\\.porntrex\\.com\\/' + pathPrefix + '\\/[^"\\/]+\\/?)"[^>]*>([\\s\\S]*?)<\\/a>', 'gi');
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

// -----------------------------------------------------------------------------
// NHÓM 1: CẤU HÌNH (Config & Metadata)
// -----------------------------------------------------------------------------
function getManifest() {
    return JSON.stringify({
        "id": "porntrex",
        "name": "PornTrex",
        "version": "1.0.0",
        "description": "Free HD Porn Videos từ porntrex.com",
        "author": "TheVinhLy",
        "baseUrl": "https://www.porntrex.com",
        "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/porntrex.ico",
        "referrer": "https://www.porntrex.com/",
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
        { slug: "latest-updates", title: "Mới Nhất",     type: "Horizontal", path: "" },
        { slug: "most-popular",   title: "Xem Nhiều",    type: "Horizontal", path: "" },
        { slug: "top-rated",      title: "Đánh Giá Cao", type: "Horizontal", path: "" }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify([
        { name: "Mới Nhất",       slug: "latest-updates" },
        { name: "Xem Nhiều",      slug: "most-popular" },
        { name: "Đánh Giá Cao",   slug: "top-rated" },
        { name: "Thể Loại",       slug: "categories" },
        { name: "Diễn Viên",      slug: "models" },
        { name: "Kênh / Channels",slug: "channels" }
    ]);
}

function getFilterConfig() {
    return JSON.stringify({ sort: [], category: [] });
}

// -----------------------------------------------------------------------------
// NHÓM 2: SINH URL
// -----------------------------------------------------------------------------
function getUrlList(slug, filtersJson) {
    var filters = JSON.parse(filtersJson || "{}");
    var page = filters.page || 1;
    slug = String(slug || "latest-updates").split("|")[0].replace(/^\/+|\/+$/g, "");

    if (slug === "home" || slug === "") {
        slug = "latest-updates";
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

    // Nếu slug chỉ chứa số ID (ví dụ: 123456) hoặc full slug (123456/name)
    if (/^\d+$/.test(slug)) {
        return BASE + "/video/" + slug + "/";
    }
    return BASE + "/video/" + slug + "/";
}

function getUrlCategories() { return BASE + "/categories/"; }
function getUrlCountries()  { return ""; }
function getUrlYears()      { return ""; }

// -----------------------------------------------------------------------------
// NHÓM 3: PARSER
// -----------------------------------------------------------------------------
function parseItemBlocks(html, hrefRegex, itemQuality) {
    var items = [];
    var seen = {};
    var blocks = html.split(/<div\s+class="[^"]*item[^"]*"/i);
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

        var im = b.match(/<img[^>]+data-original="([^"]+)"/i)
            || b.match(/<img[^>]+data-src="([^"]+)"/i)
            || b.match(/<img[^>]+src="([^"]+)"/i);
        var tm = b.match(/title="([^"]+)"/i)
            || b.match(/alt="([^"]+)"/i);

        var dur = "";
        if (itemQuality === "HD") {
            var durM = b.match(/<span[^>]*class="duration"[^>]*>[\s\S]*?(\d{1,2}:\d{2}(?::\d{2})?)/i)
                || b.match(/(\d{1,2}:\d{2}(?::\d{2})?)/);
            if (durM) dur = durM[1];
        }

        seen[id] = true;
        items.push({
            id: id,
            title: tm ? decodeHtml(tm[1]) : id.replace(/-/g, " "),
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
    var pageRe = /href="[^"]*[\?&](?:from_videos|from|page)=(\d+)[^"]*"|href="[^"]*\/(\d+)\/"/gi;
    var pm;
    while ((pm = pageRe.exec(html)) !== null) {
        var n = parseInt(pm[1] || pm[2], 10);
        if (n < 10000 && n > total) total = n;
    }
    return { currentPage: current, totalPages: total };
}

function parseListResponse(html, apiUrl) {
    var empty = JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
    try {
        html = String(html || "");
        var url = String(apiUrl || "");

        // Categories
        if (/\/categories/i.test(url) && !/\/category\//i.test(url)) {
            return JSON.stringify({
                items: parseItemBlocks(html, /href="(https?:\/\/www\.porntrex\.com\/categories\/[^"]+)"/i, "CAT"),
                pagination: parsePagination(html, url)
            });
        }

        // Models / Pornstars
        if (/\/models/i.test(url) || /\/pornstars/i.test(url)) {
            return JSON.stringify({
                items: parseItemBlocks(html, /href="(https?:\/\/www\.porntrex\.com\/models\/[^"]+)"/i, "ACTRESS"),
                pagination: parsePagination(html, url)
            });
        }

        // Channels / Studios
        if (/\/channels/i.test(url)) {
            return JSON.stringify({
                items: parseItemBlocks(html, /href="(https?:\/\/www\.porntrex\.com\/channels\/[^"]+)"/i, "CAT"),
                pagination: parsePagination(html, url)
            });
        }

        // Videos List
        return JSON.stringify({
            items: parseItemBlocks(html, /href="(https?:\/\/www\.porntrex\.com\/video\/[^"]+)"/i, "HD"),
            pagination: parsePagination(html, url)
        });
    } catch (e) {
        console.log("parseListResponse error: " + e);
        return empty;
    }
}

function parseSearchResponse(html, apiUrl) {
    return parseListResponse(html, apiUrl);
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
    var p = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i)
        || html.match(/preview_url:\s*'([^']+)'/i)
        || html.match(/poster:\s*'([^']+)'/i);
    var poster = p ? absUrl(p[1]) : "";

    // Description
    var d = html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i);

    // Duration
    var dur = html.match(/(\d{1,2}:\d{2}(?::\d{2})?)/);

    // Categories & Models
    var cats = extractTagLinks(html, "categories");
    if (cats.length === 0) cats = extractTagLinks(html, "category");
    var casts = extractTagLinks(html, "models");
    if (casts.length === 0) casts = extractTagLinks(html, "pornstars");
    var studios = extractTagLinks(html, "channels");

    return JSON.stringify({
        id: id,
        title: title,
        posterUrl: poster,
        backdropUrl: poster,
        description: d ? decodeHtml(d[1]) : "",
        servers: [{
            name: "PornTrex",
            episodes: [{
                id: id,
                name: "Full",
                slug: id || "full"
            }]
        }],
        quality: "HD",
        status: "Full",
        duration: dur ? dur[1] : "",
        casts: casts.join(", "),
        director: studios.join(", "),
        category: casts.concat(cats).join(", ")
    });
}

function parseDetailResponse(html, apiUrl, datasend) {
    html = String(html || "");
    var referer = BASE + "/";

    // Tìm video_url hoặc video_alt_url trong flashvars / script
    var matches = [];
    var re = /video(?:_alt)?_url(?:\d+)?:\s*['"]([^'"]+)['"]/gi;
    var m;
    while ((m = re.exec(html)) !== null) {
        if (m[1] && m[1].indexOf("http") === 0) {
            matches.push(m[1]);
        }
    }

    if (matches.length > 0) {
        // Lấy URL cuối (thường là chất lượng cao nhất)
        var streamUrl = matches[matches.length - 1];
        var isHls = streamUrl.indexOf(".m3u8") !== -1;
        return JSON.stringify({
            url: streamUrl,
            isEmbed: false,
            mimeType: isHls ? "application/x-mpegURL" : "video/mp4",
            headers: {
                "Referer": referer,
                "User-Agent": UA
            },
            subtitles: []
        });
    }

    // Dự phòng tìm bất kỳ link m3u8 hoặc mp4 nào trong HTML
    var m3u8Match = html.match(/["'](https?:\/\/[^"'\s]+\.m3u8[^"'\s]*)["']/i);
    if (m3u8Match) {
        return JSON.stringify({
            url: m3u8Match[1],
            isEmbed: false,
            mimeType: "application/x-mpegURL",
            headers: { "Referer": referer, "User-Agent": UA },
            subtitles: []
        });
    }

    var mp4Match = html.match(/["'](https?:\/\/[^"'\s]+\.mp4[^"'\s]*)["']/i);
    if (mp4Match) {
        return JSON.stringify({
            url: mp4Match[1],
            isEmbed: false,
            mimeType: "video/mp4",
            headers: { "Referer": referer, "User-Agent": UA },
            subtitles: []
        });
    }

    return JSON.stringify({ url: "", isEmbed: false, headers: { "Referer": referer }, subtitles: [] });
}

function parseEmbedResponse(html, sourceUrl) {
    return JSON.stringify({ url: "", isEmbed: false });
}

function parseCategoriesResponse(html, apiUrl) {
    try {
        var list = parseItemBlocks(String(html || ""), /href="(https?:\/\/www\.porntrex\.com\/categories\/[^"]+)"/i, "CAT");
        return JSON.stringify(list.map(function(item) {
            return { name: item.title, slug: item.id };
        }));
    } catch (e) { return "[]"; }
}

function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }
