// =============================================================================
// VAAPP Plugin: PornTrex (https://www.porntrex.com)
// Author: TheVinhLy | Version: 1.0.4
// =============================================================================

var BASE = "https://www.porntrex.com";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------
function absUrl(u) {
    if (!u) return "";
    u = String(u).replace(/&amp;/g, "&").replace(/\\\//g, "/").trim();
    if (u.indexOf("data:") === 0) return "";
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

// Giữ nguyên cả ID và slug: "/video/12345/ten-video/" -> "12345/ten-video"
function pathToSlug(href) {
    if (!href) return "";
    href = String(href).split("|")[0].split("#")[0].split("?")[0].replace(/\/+$/, "");
    // PornTrex hiện dùng /video/ID/slug; bỏ slug sẽ tạo URL chi tiết 404.
    var m = href.match(/\/video\/([^"'\s]+)$/i);
    if (m) return m[1];
    // Fallback: lấy phần cuối sau BASE
    return href.replace(BASE, "").replace(/^\/+|\/+$/g, "");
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
        "version": "1.0.6",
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
    // QUAN TRỌNG: porntrex trả trang chung (không có flashvars/video_url) nếu URL video kết thúc bằng "/".
    // Vì vậy URL chi tiết phải KHÔNG có dấu "/" ở cuối.
    if (slug.indexOf("http") === 0) return slug.split("#")[0].split("?")[0].replace(/\/+$/, "");
    slug = slug.replace(/^\/+/, "").replace(/^video\//, "").replace(/\/+$/, "");
    return BASE + "/video/" + slug;
}

function getUrlCategories() { return BASE + "/categories/"; }
function getUrlCountries()  { return ""; }
function getUrlYears()      { return ""; }

// -----------------------------------------------------------------------------
// NHÓM 3: PARSER
// -----------------------------------------------------------------------------
function extractCardImage(block) {
    var m = block.match(/<img[^>]+data-original="([^"]+)"/i)
        || block.match(/<img[^>]+data-src="([^"]+)"/i);
    if (m && m[1].indexOf("data:") !== 0) return absUrl(m[1]);
    var s = block.match(/<img[^>]+src="([^"]+)"/i);
    return (s && s[1].indexOf("data:") !== 0) ? absUrl(s[1]) : "";
}

function parseAnchorCards(html, hrefRegex, itemQuality) {
    var items = [];
    var seen = {};
    var blocks = html.split(/(?=<a\s+class="item"\s+href=)/i);
    blocks.shift();

    for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i].split(/<\/a>/i)[0];
        var hm = b.match(hrefRegex);
        if (!hm) continue;

        var id = hm[1].replace(BASE, "").replace(/^\/|\/$/g, "");
        if (!id || seen[id]) continue;

        var tm = b.match(/<(?:p|strong)[^>]*class="title"[^>]*>([\s\S]*?)<\/(?:p|strong)>/i)
            || b.match(/<img[^>]+alt="([^"]+)"/i)
            || b.match(/title="([^"]+)"/i);

        seen[id] = true;
        items.push({
            id: id,
            title: tm ? decodeHtml(tm[1]) : id.replace(/^[^\/]+\//, "").replace(/-/g, " "),
            posterUrl: extractCardImage(b),
            description: "",
            quality: itemQuality
        });
    }
    return items;
}

function parseItemBlocks(html, hrefRegex, itemQuality) {
    var items = [];
    var seen = {};
    var splitRe = itemQuality === "HD"
        ? /<div\s+class="video-preview-screen\b/i
        : /<div\s+class="video-item\b/i;
    var blocks = html.split(splitRe);
    blocks.shift();

    if (blocks.length === 0) {
        blocks = html.split(/<div\s+class="[^"]*video-item[^"]*"/i);
        blocks.shift();
    }

    for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        var hm = b.match(hrefRegex);
        if (!hm) continue;

        var rawHref = hm[1];
        var id = itemQuality === "HD"
            ? pathToSlug(rawHref)
            : rawHref.replace(BASE, "").replace(/^\/|\/$/g, "");
        if (!id || seen[id]) continue;

        var tm = b.match(/<p[^>]*class="inf"[^>]*>[\s\S]*?<a[^>]+>([\s\S]*?)<\/a>/i)
            || b.match(/<img[^>]+alt="([^"]+)"/i)
            || b.match(/<a[^>]+class="thumb[^"]*"[^>]+title="([^"]+)"/i);

        var dur = "";
        if (itemQuality === "HD") {
            var durM = b.match(/<(?:div|span)[^>]*class="durations?"[^>]*>[\s\S]*?(\d{1,2}:\d{2}(?::\d{2})?)/i)
                || b.match(/(\d{1,2}:\d{2}(?::\d{2})?)/);
            if (durM) dur = durM[1];
        }

        seen[id] = true;
        items.push({
            id: id,
            title: tm ? decodeHtml(tm[1]) : id.replace(/-/g, " "),
            posterUrl: extractCardImage(b),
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

        // Categories (/categories/ nhưng không phải /categories/<slug>/)
        if (/\/categories\/?(?:\?.*)?$/i.test(url)) {
            return JSON.stringify({
                items: parseAnchorCards(html, /href="(https?:\/\/www\.porntrex\.com\/categories\/[^"]+)"/i, "CAT"),
                pagination: parsePagination(html, url)
            });
        }

        // Models / Pornstars (/models/ nhưng không phải /models/<slug>/)
        if (/\/(?:models|pornstars)\/?(?:\?.*)?$/i.test(url)) {
            return JSON.stringify({
                items: parseAnchorCards(html, /href="(https?:\/\/www\.porntrex\.com\/models\/[^"]+)"/i, "ACTRESS"),
                pagination: parsePagination(html, url)
            });
        }

        // Channels / Studios (/channels/ nhưng không phải /channels/<slug>/)
        if (/\/channels\/?(?:\?.*)?$/i.test(url)) {
            return JSON.stringify({
                items: parseItemBlocks(html, /href="(https?:\/\/www\.porntrex\.com\/channels\/[^"]+)"/i, "CAT"),
                pagination: parsePagination(html, url)
            });
        }

        // Videos List (Trang chủ, Thể loại con, Diễn viên con, Channel con, Tìm kiếm)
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

    // Duration
    var dur = html.match(/(\d{1,2}:\d{2}(?::\d{2})?)/);

    // Quality cao nhất từ flashvars
    var qualityLabel = "HD";
    var qm = html.match(/video_alt_url\d*_text:\s*'([^']+)'/gi);
    if (qm && qm.length > 0) {
        var lastQ = qm[qm.length - 1].match(/:\s*'([^']+)'/);
        if (lastQ && lastQ[1]) {
            qualityLabel = /4k|2160/i.test(lastQ[1]) ? "4K" : (/1080/i.test(lastQ[1]) ? "1080p" : (/720/i.test(lastQ[1]) ? "720p" : lastQ[1]));
        }
    }

    // Chỉ lấy Models / Categories / Channels / Description trong khối #tab_video_info của video hiện tại
    var infoIdx = html.indexOf('id="tab_video_info"');
    var infoEnd = infoIdx !== -1 ? html.indexOf('id="tab_report', infoIdx) : -1;
    var infoSection = infoIdx !== -1
        ? html.substring(infoIdx, infoEnd !== -1 ? infoEnd : infoIdx + 12000)
        : html;

    var casts = extractTagLinks(infoSection, "models");
    if (casts.length === 0) casts = extractTagLinks(infoSection, "pornstars");

    var cats = extractTagLinks(infoSection, "categories");
    if (cats.length === 0) cats = extractTagLinks(infoSection, "category");
    if (cats.length === 0) {
        var vcMatch = html.match(/video_categories:\s*'([^']+)'/i);
        if (vcMatch) {
            vcMatch[1].split(",").forEach(function(c) {
                c = c.trim();
                if (c) cats.push(c);
            });
        }
    }
    var studios = extractTagLinks(infoSection, "channels");

    // Description: ưu tiên mô tả thật trong .videodesc, ghép thêm diễn viên ở đầu
    var vdMatch = infoSection.match(/class="videodesc[^"]*"[\s\S]*?<div[^>]*class="items-holder"[^>]*>([\s\S]*?)<\/div>/i);
    var dMeta = html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i);
    var rawDesc = vdMatch ? decodeHtml(vdMatch[1]) : (dMeta ? decodeHtml(dMeta[1]) : "");
    rawDesc = rawDesc.replace(/\s*\|\s*Watch your favorite HD.*$/i, "").trim();

    var castNames = [];
    for (var i = 0; i < casts.length; i++) {
        var nm = casts[i].match(/^\[([^\]]+)\]/);
        if (nm) castNames.push(nm[1]);
    }
    var descParts = [];
    if (castNames.length > 0) descParts.push("Diễn viên: " + castNames.join(", "));
    if (rawDesc && rawDesc.toLowerCase() !== title.toLowerCase()) {
        descParts.push(rawDesc);
    } else if (cats.length > 0) {
        var catNames = [];
        for (var j = 0; j < cats.length; j++) {
            var cm2 = cats[j].match(/^\[([^\]]+)\]/);
            catNames.push(cm2 ? cm2[1] : cats[j]);
        }
        descParts.push("Thể loại: " + catNames.join(", "));
    }
    var descText = descParts.join(". ") || rawDesc || title;

    return JSON.stringify({
        id: id,
        title: title,
        posterUrl: poster,
        backdropUrl: poster,
        description: descText,
        servers: [{
            name: "PornTrex",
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
 * parseDetailResponse - Lấy link video trực tiếp từ flashvars hoặc fallback tìm m3u8/mp4
 * Cập nhật regex để khớp nhiều định dạng flashvars mới của porntrex.com
 */
function parseDetailResponse(html, apiUrl, datasend) {
    html = String(html || "");
    var referer = BASE + "/";

    // Tìm video_url / video_alt_url trong flashvars và sắp xếp chất lượng cao → thấp
    // Hỗ trợ nhiều pattern: video_url, video_alt_url, video_alt_url1, video_alt_url2, video_alt_url3, ...
    var candidates = [];
    var re = /video(?:_alt)?_url(?:\d+)?:\s*['"]([^'"]+)['"]/gi;
    var m;
    while ((m = re.exec(html)) !== null) {
        var u = absUrl(m[1]);
        // KVS có thể bọc link dạng "function/0/https://..." -> bỏ tiền tố
        u = u.replace(/^.*?function\/\d+\/(?=https?:)/i, "");
        if (u.indexOf("http") === 0 && /\/get_file\/|\.(?:mp4|m3u8)/i.test(u)) {
            // Thử lấy chất lượng từ tên file: _1080.mp4, _720.mp4, _480.mp4, _2160.mp4, ...
            var qm = u.match(/_(\d{3,4})p?\.(?:mp4|m3u8)/i);
            candidates.push({ url: u, q: qm ? parseInt(qm[1], 10) : 480 });
        }
    }

    if (candidates.length > 0) {
        candidates.sort(function(a, b) { return b.q - a.q; });
        var streamUrl = candidates[0].url;
        var isHls = streamUrl.indexOf(".m3u8") !== -1;
        console.log("parseDetailResponse: found " + candidates.length + " candidates, picked " + streamUrl);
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

    // Dự phòng 1: Tìm link m3u8 trong HTML (kể cả dạng escaped \/)
    var plainHtml = html.replace(/\\\//g, "/");
    var m3u8Match = plainHtml.match(/["'](https?:\/\/[^"'\s]+\.m3u8[^"'\s]*)["']/i);
    if (m3u8Match) {
        console.log("parseDetailResponse: fallback m3u8 = " + m3u8Match[1]);
        return JSON.stringify({
            url: m3u8Match[1],
            isEmbed: false,
            mimeType: "application/x-mpegURL",
            headers: { "Referer": referer, "User-Agent": UA },
            subtitles: []
        });
    }

    // Dự phòng 2: Tìm link mp4 trực tiếp
    var mp4Match = plainHtml.match(/["'](https?:\/\/[^"'\s]+\.mp4[^"'\s]*)["']/i);
    if (mp4Match) {
        console.log("parseDetailResponse: fallback mp4 = " + mp4Match[1]);
        return JSON.stringify({
            url: mp4Match[1],
            isEmbed: false,
            mimeType: "video/mp4",
            headers: { "Referer": referer, "User-Agent": UA },
            subtitles: []
        });
    }

    // Dự phòng 3: Tìm trong các script tag data-video-url, data-src, v.v.
    var dataVideoMatch = html.match(/data-video-(?:url|src)=["']([^"']+)["']/i)
        || html.match(/data-src=["']([^"']+\.(?:mp4|m3u8)[^"']*)["']/i);
    if (dataVideoMatch) {
        console.log("parseDetailResponse: fallback data-video = " + dataVideoMatch[1]);
        var u = absUrl(dataVideoMatch[1]);
        var isHls2 = u.indexOf(".m3u8") !== -1;
        return JSON.stringify({
            url: u,
            isEmbed: false,
            mimeType: isHls2 ? "application/x-mpegURL" : "video/mp4",
            headers: { "Referer": referer, "User-Agent": UA },
            subtitles: []
        });
    }

    console.log("parseDetailResponse: KHÔNG TÌM THẤY LINK VIDEO");
    return JSON.stringify({ url: "", isEmbed: false, headers: { "Referer": referer }, subtitles: [] });
}

function parseEmbedResponse(html, sourceUrl) {
    return JSON.stringify({ url: "", isEmbed: false });
}

function parseCategoriesResponse(html, apiUrl) {
    try {
        var list = parseAnchorCards(String(html || ""), /href="(https?:\/\/www\.porntrex\.com\/categories\/[^"]+)"/i, "CAT");
        return JSON.stringify(list.map(function(item) {
            return { name: item.title, slug: item.id };
        }));
    } catch (e) { return "[]"; }
}

function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }