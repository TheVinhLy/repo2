// =============================================================================
// VAAPP Plugin: HQPorner  (https://hqporner.com)
// Author: TheVinhLy  |  Version: 1.0.17
// =============================================================================

var BASE = "https://hqporner.com";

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

// "/hdporn/12345-ten-video.html" -> "12345-ten-video.html"
function pathToId(href) {
    var m = String(href).match(/\/hdporn\/([^"'?#|\s]+)/i);
    return m ? m[1] : "";
}

// Nhận href dạng "/actress/x", "actress/x", "https://hqporner.com/actress/x"
var ACTRESS_RE = '<a[^>]+href=["\']?(?:https?:)?(?:\\/\\/(?:www\\.)?hqporner\\.com)?\\/?actress\\/([^"\'\\/?#\\s>]+)[^"\'>]*["\']?[^>]*>([\\s\\S]*?)<\\/a>';
var CATEGORY_RE = '<a[^>]+href=["\']?(?:https?:)?(?:\\/\\/(?:www\\.)?hqporner\\.com)?\\/?category\\/([^"\'\\/?#\\s>]+)[^"\'>]*["\']?[^>]*>([\\s\\S]*?)<\\/a>';

// Tên từ nội dung thẻ <a>, nếu rỗng thì lấy từ title="" / alt="" / slug
function linkName(inner, tag, slug) {
    var n = decodeHtml(inner);
    if (!n) {
        var t = String(tag || "").match(/(?:title|alt)=["']([^"']+)["']/i) || String(inner || "").match(/alt=["']([^"']+)["']/i);
        n = t ? decodeHtml(t[1]) : "";
    }
    if (!n) n = decodeURIComponent(String(slug || "")).replace(/[-_+]/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    return n;
}

function pageFromUrl(url) {
    url = String(url || "").split("|")[0];
    var m = url.match(/[?&]p=(\d+)/) || url.match(/\/(\d+)\/?$/);
    return m ? parseInt(m[1], 10) : 1;
}

// =============================================================================
// NHÓM 1: CẤU HÌNH  (trong getManifest chỉ dùng string literal, không nối chuỗi)
// =============================================================================
function getManifest() {
    return JSON.stringify({
        "id": "hqporner",
        "name": "HQPorner",
        "version": "1.0.21",
        "description": "Video HD 18+ từ hqporner.com",
        "author": "TheVinhLy",
        "baseUrl": "https://hqporner.com",
        "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/hqporner.ico",
        "referrer": "https://hqporner.com/",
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
        { slug: 'hdporn', title: 'Mới Nhất', type: 'Horizontal', path: '' },
        { slug: 'top/week', title: 'Top Tuần', type: 'Horizontal', path: '' },
        { slug: 'top/month', title: 'Top Tháng', type: 'Horizontal', path: '' }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify([
        { name: 'Mới Nhất', slug: 'hdporn' },
        { name: 'Top Tuần', slug: 'top/week' },
        { name: 'Top Tháng', slug: 'top/month' },
        { name: 'Top Mọi Thời Đại', slug: 'top' },
        { name: 'Thể Loại', slug: 'categories' },
        { name: 'Diễn Viên', slug: 'girls' }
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
    slug = String(slug || "hdporn").split("|")[0].replace(/^\/+|\/+$/g, "");
    slug = slug.replace(/^https?:\/\/(?:www\.)?hqporner\.com\/?/i, "").replace(/^\/+|\/+$/g, "");
    console.log("getUrlList slug=" + slug + " page=" + page);
    if (slug.indexOf("actress/") === 0) slug = "actress/" + encodeURIComponent(decodeURIComponent(slug.substring(8)));

    if (slug === "actresses") slug = "girls";
    if (slug === "categories" || slug === "girls") {
        return BASE + "/" + slug + (page > 1 ? "/" + page : "");
    }
    if (slug === "hdporn" || slug === "") {
        return page > 1 ? BASE + "/hdporn/" + page : BASE + "/";
    }
    // top/..., category/..., actress/... : giữ nguyên path
    if (slug.indexOf("top") !== 0 && slug.indexOf("category/") !== 0 && slug.indexOf("actress/") !== 0) {
        slug = "category/" + slug;
    }
    return BASE + "/" + slug + (page > 1 ? "/" + page : "");
}

function getUrlSearch(keyword, filtersJson) {
    var page = JSON.parse(filtersJson || "{}").page || 1;
    var url = BASE + "/?q=" + encodeURIComponent(keyword);
    if (page > 1) url += "&p=" + page;
    return url;
}

// slug = "12345-ten-video.html" (id từ parseListResponse)
function getUrlDetail(slug, datasend) {
    if (!slug) return "";
    slug = String(slug).split("|")[0];
    if (slug.indexOf("http") === 0) return slug;
    slug = slug.replace(/^\/+/, "").replace(/^hdporn\//, "");
    return BASE + "/hdporn/" + slug;
}

function getUrlCategories() { return BASE + "/categories"; }
function getUrlCountries() { return ""; }
function getUrlYears() { return ""; }

// =============================================================================
// NHÓM 3: PARSER
// =============================================================================
// Parse các thẻ <section class="box feature"> dùng chung cho Video, Thể loại và Diễn viên.
// Hỗ trợ giữ poster từ thẻ chính trước, sau đó bổ sung link phụ (nếu có) không làm mất ảnh.
function parseBoxGrid(html, pathPrefix, itemQuality, fallbackRe) {
    var items = [];
    var seen = {};
    var blocks = html.split(/<section[^>]*class="[^"]*box feature[^"]*"[^>]*>/i);
    blocks.shift();

    if (blocks.length === 0 && itemQuality === "HD") {
        blocks = html.split(/(?=<a[^>]+href="\/hdporn\/[^"]+\.html")/i);
        blocks.shift();
    }

    var hrefRe = itemQuality === "HD"
        ? /href="(\/hdporn\/[^"]+\.html)"/i
        : new RegExp('href=["\']?(?:https?:)?(?:\\/\\/(?:www\\.)?hqporner\\.com)?\\/?' + pathPrefix + '\\/([^"\'\\/?#\\s>]+)', 'i');

    var BAD_IMG = /\/assets\/|apple-|emoji|twemoji|logo|favicon|icon|sprite|blank|\.svg|\.gif/i;

    for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        // Bỏ qua khối thống kê/tìm kiếm ở header (<section class="box feature"><div class="box post-summary">)
        if (/^\s*<div[^>]+box post-summary/i.test(b)) continue;
        // Giữ tối đa phần đầu thẻ để không quét lan sang sidebar bên phải
        var card = b.split(/<\/section>/i)[0];
        var hm = card.match(hrefRe);
        if (!hm) continue;

        var id = itemQuality === "HD" ? pathToId(hm[1]) : (pathPrefix + "/" + hm[1]);
        if (!id || seen[id]) continue;

        var im = card.match(/<img[^>]+(?:data-src|src)="([^"]+)"/i);
        var poster = (im && !BAD_IMG.test(im[1])) ? absUrl(im[1]) : "";
        var tm = card.match(/<h3[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i)
            || card.match(/<img[^>]+alt="([^"]+)"/i);
        var title = tm ? decodeHtml(tm[1]) : linkName("", "", hm[1].replace(/^\d+-/, "").replace(/\.html$/, ""));

        var dur = "";
        if (itemQuality === "HD") {
            var dm = card.match(/<(?:span|li)[^>]*fa-clock-o[^>]*>\s*([^<]+)/i)
                || card.match(/\b(?:\d+\s*h\s*)?\d+\s*m(?:\s*\d+\s*s)?\b/i)
                || card.match(/(\d{1,2}:\d{2}(?::\d{2})?)|(\d+\s*(?:min|mins|minutes))/i);
            if (dm) dur = decodeHtml(dm[1] || dm[0]);
        }

        seen[id] = true;
        var entry = {
            id: id,
            title: title,
            posterUrl: poster,
            quality: itemQuality
        };
        if (itemQuality === "HD") {
            entry.description = dur;
            if (poster) entry.datasend = "poster=" + encodeURIComponent(poster);
        }
        items.push(entry);
    }

    if (fallbackRe) {
        var m;
        while ((m = fallbackRe.exec(html)) !== null) {
            var slug = pathPrefix + "/" + m[1];
            var name = linkName(m[2], m[0], m[1]);
            if (!name || seen[slug]) continue;
            seen[slug] = true;
            var imgM = m[2].match(/<img[^>]+(?:data-src|src)="([^"]+)"/i);
            items.push({
                id: slug,
                title: name,
                posterUrl: imgM ? absUrl(imgM[1]) : "",
                quality: itemQuality
            });
        }
    }
    return items;
}

function parseListResponse(html, apiUrl) {
    var empty = JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
    try {
        html = String(html || "");
        var url = String(apiUrl || "");

        // --- Trang Thể loại: ưu tiên 64 thẻ có ảnh trước ---
        if (/\/categories(?:\/|$|\?)/i.test(url)) {
            var catItems = parseBoxGrid(html, "category", "CAT", new RegExp(CATEGORY_RE, "gi"));
            return JSON.stringify({ items: catItems, pagination: { currentPage: 1, totalPages: 1 } });
        }

        // --- Trang Diễn viên (/girls): ưu tiên 55 thẻ có ảnh trước, sau đó bổ sung danh sách A-Z ---
        if (/\/(?:actresses|girls)(?:\/|$|\?)/i.test(url)) {
            var actItems = parseBoxGrid(html, "actress", "ACTRESS", new RegExp(ACTRESS_RE, "gi"));
            return JSON.stringify({ items: actItems, pagination: { currentPage: 1, totalPages: 1 } });
        }

        // --- Danh sách video ---
        var items = parseBoxGrid(html, "hdporn", "HD", null);

        // Phân trang
        var current = pageFromUrl(url);
        var total = current;
        var re = /href="[^"]*(?:\/hdporn\/|\/top\/[a-z]+\/|\/category\/[^"\/]+\/|\/actress\/[^"\/]+\/|[?&]p=)(\d+)\/?"/gi;
        var pm;
        while ((pm = re.exec(html)) !== null) {
            var n = parseInt(pm[1], 10);
            if (n < 5000 && n > total) total = n; // bỏ qua id video (số lớn)
        }

        return JSON.stringify({
            items: items,
            pagination: { currentPage: current, totalPages: total }
        });
    } catch (e) {
        console.log("parseListResponse lỗi: " + e);
        return empty;
    }
}

function parseSearchResponse(html, apiUrl) {
    return parseListResponse(html, apiUrl);
}

// Bảng chọn chất lượng: mặc định 1080p ở đầu; 4K chỉ hiện khi video có dấu hiệu 4K.
// Mỗi mục: url = trang xem (App fetch), datasend = "q=<chiều cao>" mang sang parseDetailResponse.
function buildQualityOptions(id, textForDetect) {
    var pageUrl = BASE + "/hdporn/" + id;
    var opts = [{ name: "1080p Full HD (mặc định)", url: pageUrl, datasend: "q=1080" }];
    if (/\b4k\b|2160/i.test(textForDetect || "")) {
        opts.push({ name: "4K (2160p) - nặng", url: pageUrl, datasend: "q=2160" });
    }
    opts.push({ name: "720p HD", url: pageUrl, datasend: "q=720" });
    opts.push({ name: "360p", url: pageUrl, datasend: "q=360" });
    return opts;
}

// Chọn bản cao nhất không vượt quá "want"; nếu không có thì lấy bản thấp nhất hiện có.
function pickStream(streams, want) {
    want = want || 1080;
    var under = null, lowest = null;
    for (var i = 0; i < streams.length; i++) {
        var s = streams[i];
        if (!lowest || s.q < lowest.q) lowest = s;
        if (s.q > 0 && s.q <= want && (!under || s.q > under.q)) under = s;
    }
    return under || lowest || streams[0];
}

/**
 * Mỗi video = 1 server, 1 tập (kèm bảng chọn chất lượng). slug tập duy nhất theo id video.
 * casts/category dùng Markdown link để App mở trang diễn viên/thể loại.
 */
function parseMovieDetail(html, apiUrl, datasend) {
    html = String(html || "");
    var id = pathToId(apiUrl || "");
    if (!id) {
        var c = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i);
        if (c) id = pathToId(c[1]);
    }

    var t = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
        || html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i);
    var title = t ? decodeHtml(t[1]) : "Video";

    // Gom mọi ảnh ứng viên, bỏ emoji/logo/icon/placeholder rồi chọn ảnh video thật
    var cands = [];
    function addCand(u) { if (u) { u = absUrl(u); if (cands.indexOf(u) < 0) cands.push(u); } }
    var cm0;
    var cr0 = /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/gi;
    while ((cm0 = cr0.exec(html)) !== null) addCand(cm0[1]);
    var cr1 = /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/gi;
    while ((cm0 = cr1.exec(html)) !== null) addCand(cm0[1]);
    var cr2 = /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/gi;
    while ((cm0 = cr2.exec(html)) !== null) addCand(cm0[1]);
    var cr3 = /<video[^>]+poster=["']([^"']+)["']/gi;
    while ((cm0 = cr3.exec(html)) !== null) addCand(cm0[1]);
    var cr4 = /["']?poster["']?\s*[:=]\s*["']([^"']+)["']/gi;
    while ((cm0 = cr4.exec(html)) !== null) addCand(cm0[1]);
    var cr5 = /(?:data-src|data-original|src)=["']([^"']+\.(?:jpe?g|webp|png)(?:\?[^"']*)?)["']/gi;
    while ((cm0 = cr5.exec(html)) !== null) addCand(cm0[1]);
    var BAD = /\/assets\/|apple-|images\/common|mainMenu|emoji|twemoji|noto|1f[0-9a-f]{3}|logo|favicon|icon|sprite|placeholder|default|blank|avatar|banner|\.svg|\.gif|flag/i;
    var poster = "";
    var pm0 = String(datasend || "").match(/poster=([^&|]+)/);
    if (pm0) { try { poster = decodeURIComponent(pm0[1]); } catch (e) { poster = pm0[1]; } }
    for (var ci = 0; !poster && ci < cands.length; ci++) { if (!BAD.test(cands[ci])) { poster = cands[ci]; break; } }
    console.log("DETAIL ảnh ứng viên (" + cands.length + "): " + cands.slice(0, 6).join(" | "));
    console.log("DETAIL poster = " + (poster || "KHÔNG THẤY"));

    var d = html.match(/<meta[^>]+(?:name="description"|property="og:description")[^>]+content="([^"]*)"/i);

    // Chỉ quét diễn viên và thể loại trong phần nội dung chính của video (tránh lẫn sidebar)
    var h1Idx = html.search(/<h1\b/i);
    var sideIdx = h1Idx !== -1 ? html.indexOf('class="sidebar"', h1Idx) : -1;
    var metaScope = h1Idx !== -1
        ? html.substring(h1Idx, sideIdx !== -1 ? sideIdx : h1Idx + 5000)
        : html;

    var casts = [];
    var castNames = [];
    var seenA = {};
    var cr = new RegExp(ACTRESS_RE, "gi");
    var cm;
    while ((cm = cr.exec(metaScope)) !== null) {
        var aslug = cm[1];
        var name = linkName(cm[2], cm[0], aslug);
        if (name && !seenA[aslug]) {
            seenA[aslug] = true;
            casts.push("[" + name + "](actress/" + aslug + ")");
            castNames.push(name);
        }
    }

    var cats = [];
    var seenC = {};
    var gr = new RegExp(CATEGORY_RE, "gi");
    var gm;
    while ((gm = gr.exec(metaScope)) !== null) {
        var cn = linkName(gm[2], gm[0], gm[1]);
        if (cn && !seenC[gm[1]]) {
            seenC[gm[1]] = true;
            cats.push("[" + cn + "](category/" + gm[1] + ")");
        }
    }

    var durMatch = metaScope.match(/<li[^>]*fa-clock-o[^>]*>([^<]+)<\/li>/i)
        || html.match(/(\d{1,3})\s*(?:min|mins|minutes)/i);
    var durText = "";
    if (durMatch) {
        durText = durMatch[1].trim();
        if (/^\d+$/.test(durText)) durText += " Phút";
    }

    // Làm sạch mô tả SEO mặc định ("Watch porn video ... in high definition for free.") và giữ đủ nội dung + tên diễn viên
    var rawDesc = d ? decodeHtml(d[1]) : "";
    var cleanDesc = rawDesc
        .replace(/^Watch porn video .*? in high definition for free\.\s*/i, "")
        .replace(/^Video duration is [^.]+\.\s*/i, "")
        .replace(/^Tags related to this video:\s*/i, "Tags: ")
        .trim();
    var descParts = [];
    if (castNames.length > 0) descParts.push("Diễn viên: " + castNames.join(", "));
    if (cleanDesc) descParts.push(cleanDesc);
    var descText = descParts.join(". ") || rawDesc;

    var qSource = title + " " + cats.join(" ");
    var qualityLabel = /4k|2160/i.test(qSource) ? "4K" : (/1080p/i.test(qSource) ? "1080p" : "HD");

    return JSON.stringify({
        id: id,
        title: title,
        posterUrl: poster,
        backdropUrl: poster,
        description: descText,
        servers: [
            {
                name: "HQPorner",
                episodes: [
                    {
                        name: "Full",
                        slug: id || "full",
                        id: BASE + "/hdporn/" + id,
                        ids: buildQualityOptions(id, html + " " + title)
                    }
                ]
            }
        ],
        quality: qualityLabel,
        status: "Full",
        duration: durText,
        casts: casts.join(", "),
        // TV không hiện mục "Diễn viên" -> đưa thêm diễn viên (kèm hyperlink) vào đầu mục Thể loại
        category: casts.concat(cats).join(", ")
    });
}

/**
 * Trang xem: nếu có sẵn mp4/m3u8 → phát luôn; nếu có iframe → isEmbed:true
 * để App fetch tiếp và gọi parseEmbedResponse().
 */
function parseDetailResponse(html, apiUrl, datasend) {
    html = String(html || "");
    var referer = BASE + "/";

    // KHÔNG lấy mp4/m3u8 nằm trên trang hqporner: đó là video quảng cáo/preview.
    // Video thật chỉ lấy ở bước embed (trang player).
    var found = extractStreams(html);
    console.log("DETAIL mp4 trên trang hqporner (bỏ qua): " + found.length + (found.length ? " vd " + found[0].url : ""));

    var m = html.match(/["']((?:https?:)?\/\/(?:www\.)?mydaddy\.cc\/[^"'\s]+)["']/i)
        || html.match(/<iframe[^>]+src=["']([^"']*(?:\/video\/|embed|player)[^"']*)["']/i)
        || html.match(/["'](\/blocks\/altplayer\.php\?[^"']+)["']/i)
        || html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    console.log("DETAIL iframe = " + (m ? m[1] : "KHÔNG THẤY"));

    if (!m) {
        console.log("parseDetailResponse: không thấy iframe/nguồn video");
        return JSON.stringify({ url: "", isEmbed: false, headers: { "Referer": referer }, subtitles: [] });
    }

    // Chất lượng người dùng chọn (datasend "q=720"); mặc định 1080. Gắn |data:q=… để
    // parseEmbedResponse đọc lại (App cắt phần |data trước khi gửi request).
    var qm = String(datasend || "").match(/q=(\d+)/);
    var wantQ = qm ? qm[1] : "1080";

    return JSON.stringify({
        url: absUrl(m[1]) + "|data:q=" + wantQ,
        // App fetch trang player kèm Referer hqporner (mydaddy.cc chặn khi thiếu Referer),
        // rồi gọi parseEmbedResponse() để lấy link mp4 thật (giống cách MissAV lấy m3u8).
        isEmbed: true,
        headers: {
            // Giống hệt request iframe mà trình duyệt gửi tới mydaddy.cc (lấy từ DevTools)
            "Referer": referer,
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Sec-Fetch-Dest": "iframe",
            "Sec-Fetch-Mode": "navigate",
            "Sec-Fetch-Site": "cross-site"
        },
        subtitles: []
    });
}

/**
 * Bước embed (tối đa 3 lần): có thể là trang trung gian (chứa iframe tiếp)
 * hoặc trang player (chứa mp4).
 */
function parseEmbedResponse(html, sourceUrl) {
    html = String(html || "").replace(/\\u002F/gi, "/").replace(/\\x2F/gi, "/");
    // Log để xem HTML player thật trong Console Toast (bật debug trong manifest)
    console.log("EMBED url=" + sourceUrl + " len=" + html.length);
    console.log("EMBED head=" + html.substring(0, 1500));
    var kpos = html.search(/mp4|m3u8|eval\(|atob\(|bigcdn/i);
    if (kpos !== -1) console.log("EMBED ctx=" + html.substring(Math.max(0, kpos - 300), kpos + 500));
    var src = String(sourceUrl || "").split("|")[0];
    var wm = String(sourceUrl || "").match(/\|data:q=(\d+)/);
    var want = wm ? parseInt(wm[1], 10) : 1080;
    var om = src.match(/^(https?:\/\/[^\/]+)/i);
    var origin = om ? om[1] : BASE;

    var streams = extractStreams(html);
    if (streams.length > 0) {
        var best = pickStream(streams, want);
        return JSON.stringify({
            url: best.url,
            isEmbed: false,
            mimeType: best.url.indexOf(".m3u8") !== -1 ? "application/x-mpegURL" : "video/mp4",
            headers: { "Referer": origin + "/" }
        });
    }

    var f = html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (f) {
        return JSON.stringify({
            url: absUrl(f[1]),
            isEmbed: true,
            headers: { "Referer": src || BASE + "/" }
        });
    }

    console.log("parseEmbedResponse: không tìm thấy stream");
    return JSON.stringify({ url: "", isEmbed: false });
}

// Lấy các nguồn mp4/m3u8, sắp xếp chất lượng cao → thấp
function extractStreams(html) {
    var out = [];
    var seen = {};

    function push(u, label) {
        u = absUrl(u);
        if (!u || seen[u]) return;
        seen[u] = true;
        // Chất lượng lấy từ tên file (vd .../1080.mp4), không lấy số trong token
        var qm = u.match(/\/(\d{3,4})p?\.(?:mp4|m3u8)/i) || String(label || "").match(/^(\d{3,4})p?$/);
        out.push({ url: u, q: qm ? parseInt(qm[1], 10) : 0 });
    }

    var r1 = /<source[^>]+src=["']([^"']+)["'][^>]*>/gi;
    var m;
    while ((m = r1.exec(html)) !== null) {
        var title = m[0].match(/(?:title|label|res|size)=["']([^"']+)["']/i);
        push(m[1], title ? title[1] : m[1]);
    }

    // Bắt mọi URL .mp4/.m3u8 trong trang (kể cả dạng \/ hoặc // không có https:)
    var plain = html.replace(/\\\//g, "/");
    var r2 = /(?:https?:)?\/\/[^"'\s<>\\]+?\.(?:mp4|m3u8)(?:\?[^"'\s<>\\]*)?/gi;
    while ((m = r2.exec(plain)) !== null) push(m[0], m[0]);

    out.sort(function (a, b) { return b.q - a.q; });
    return out;
}

function parseCategoriesResponse(html, apiUrl) {
    try {
        var list = parseBoxGrid(String(html || ""), "category", "CAT", new RegExp(CATEGORY_RE, "gi"));
        return JSON.stringify(list.map(function (item) {
            return { name: item.title, slug: item.id };
        }));
    } catch (e) { return "[]"; }
}
function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }
