/* ═══════════════════════════════════════════════════════════════
   TRUYENSEXVN PLUGIN — VAAPP NOVEL
   Site: https://www.truyensexvn.com
   ═══════════════════════════════════════════════════════════════ */

var BASEURL = "https://www.truyensexvn.com";
var VERSION = "1.0.0";
var SECTIONS = [
    {
        "slug": "/the-loai/truyen-sex-dai-tap",
        "title": "Truyện dài tập"
    },
    {
        "slug": "/the-loai/loan-luan",
        "title": "Loạn luân"
    },
    {
        "slug": "/the-loai/anh-em",
        "title": "Anh em"
    },
    {
        "slug": "/the-loai/bao-dam",
        "title": "Bạo dâm"
    },
    {
        "slug": "/the-loai/bien-thai",
        "title": "Biến thái"
    }
];

function getManifest() {
    return _manifest({ id: "truyensexvn", name: "TruyenSexVN", version: VERSION, description: "Truyện sex dài tập, truyện người lớn - truyensexvn.com" });
}

/* ═══════════════════════════════════════════════════════════════
   HELPERS CHUNG (NOVEL)
   ═══════════════════════════════════════════════════════════════ */
var RAW = "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/";

function _log(s) { try { log(s); } catch (e) {} }

/* App không decode SVG data URI → dùng ảnh PNG có chữ làm bìa */
function _cover(title) {
    var t = String(title || "Truyện").trim() || "Truyện";
    if (t.length > 42) t = t.substring(0, 42);
    return "https://placehold.co/300x450/16202D/FFFFFF/png?text=" + encodeURIComponent(t);
}

function _dec(s) {
    if (!s) return "";
    return String(s)
        .replace(/&nbsp;/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;|&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#8211;|&#8212;/g, "-")
        .replace(/&#8216;|&#8217;/g, "'")
        .replace(/&#8220;|&#8221;/g, '"')
        .replace(/&#8230;/g, "…")
        .replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCharCode(parseInt(h, 16)); })
        .replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(parseInt(d, 10)); })
        .replace(/&amp;/g, "&");
}

function _strip(s) {
    return _dec(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function _short(s, n) {
    s = _strip(s);
    n = n || 250;
    return s.length > n ? s.substring(0, n) + "..." : s;
}

function _page(filtersJson) {
    try { return parseInt(JSON.parse(filtersJson || "{}").page, 10) || 1; } catch (e) { return 1; }
}

function _pageFromUrl(url) {
    var m = String(url || "").split("|")[0].match(/[?&](?:page|paged)=(\d+)/);
    return m ? parseInt(m[1], 10) : 1;
}

function _maxPage(html, re) {
    var max = 1, m;
    re = re || /[?&]page=(\d+)/g;
    while ((m = re.exec(html)) !== null) {
        var n = parseInt(m[1], 10);
        if (n > max && n < 100000) max = n;
    }
    return max;
}

function _abs(u) {
    u = _dec(String(u || "").trim());
    if (!u) return "";
    if (u.indexOf("//") === 0) return "https:" + u;
    if (u.indexOf("http") === 0) return u;
    return BASEURL + (u.charAt(0) === "/" ? u : "/" + u);
}

function _metaContent(html, prop) {
    var re = new RegExp('<meta[^>]+(?:property|name)=["\']' + prop + '["\'][^>]*content=["\']([^"\']*)["\']', "i");
    var m = html.match(re);
    return m ? _dec(m[1]).trim() : "";
}

function _cleanContent(h) {
    return String(h || "")
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
        .replace(/<form[\s\S]*?<\/form>/gi, "")
        .replace(/<nav[\s\S]*?<\/nav>/gi, "")
        .replace(/<ins[\s\S]*?<\/ins>/gi, "")
        .replace(/<button[\s\S]*?<\/button>/gi, "")
        .replace(/<svg[\s\S]*?<\/svg>/gi, "")
        .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "")
        .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "")
        .trim();
}

function _contentResult(h) {
    h = _cleanContent(h);
    if (!h || _strip(h).length < 20) {
        h = '<p style="text-align:center;padding:40px;color:#888">Không tìm thấy nội dung chương</p>';
    }
    return JSON.stringify({ isEmbed: false, content: h });
}

function _chapter(url, n, name) {
    return { id: url, url: url, name: name || ("Chương " + n), slug: "chuong-" + n };
}

/* Gói kết quả detail theo chuẩn chapterMeta (mode server, 1 trang) */
function _detailResult(slug, title, desc, chapters, extra, pageUrl) {
    extra = extra || {};
    var cm = {
        mode: "server",
        totalChapters: chapters.length,
        totalPages: 1,
        pageSize: Math.max(chapters.length, 1),
        pageUrlPattern: pageUrl || "",
        chapterUrlPattern: "",
        slug: slug,
        firstPageChapters: chapters,
        pageDirection: "asc"
    };
    return JSON.stringify({
        id: slug,
        title: title || "Truyện",
        posterUrl: _cover(title),
        backdropUrl: _cover(title),
        description: desc || "",
        category: extra.category || "",
        casts: extra.author || "",
        status: chapters.length + " chương",
        chapterMeta: cm,
        servers: [{ name: "Danh sách chương", episodes: chapters, chapterPagination: cm }]
    });
}

function _listResult(items, cur, total) {
    cur = cur || 1;
    /* Không thấy link phân trang nhưng trang đầy → cho phép tải trang sau */
    if ((total || 1) <= cur && items.length >= 20) total = cur + 1;
    return JSON.stringify({
        items: items,
        pagination: { currentPage: cur || 1, totalPages: Math.max(total || 1, cur || 1), totalItems: items.length, itemsPerPage: items.length }
    });
}

function _manifest(o) {
    return JSON.stringify({
        id: o.id,
        name: o.name,
        version: o.version,
        author: "VAAPP",
        description: o.description,
        baseUrl: BASEURL,
        imageReferer: BASEURL + "/",
        iconUrl: RAW + o.id + ".ico",
        referrer: BASEURL + "/",
        isEnabled: true,
        isAdult: false,
        type: "NOVEL",
        layoutType: "VERTICAL",
        playerType: "exoplayer"
    });
}

function getPrimaryCategories() {
    var s = JSON.parse(getHomeSections());
    var out = [];
    for (var i = 0; i < s.length; i++) out.push({ slug: s[i].slug, name: s[i].title });
    return JSON.stringify(out);
}

function getFilterConfig() {
    return JSON.stringify({ category: JSON.parse(getPrimaryCategories()) });
}

function parseSearchResponse(html, apiUrl) {
    return parseListResponse(html, apiUrl);
}

function parseEmbedResponse(html, url) {
    return JSON.stringify({ url: url, isEmbed: false });
}

/* ═══════════════════════════════════════════════════════════════
   TRUYENSEXVN
   List:   /the-loai/<slug>?page=N  → div.noibat a[href=/truyen-sex/<slug>/phan-1]
   Detail: /truyen-sex/<slug>/phan-1 → <script id="readComic">{name,count,des}</script>
   Chương: /truyen-sex/<slug>/phan-N, nội dung = các <p> sau div.phdr
   Search: /tim-truyen?q=
   ═══════════════════════════════════════════════════════════════ */
function getHomeSections() {
    var out = [];
    for (var i = 0; i < SECTIONS.length; i++) out.push({ slug: SECTIONS[i].slug, title: SECTIONS[i].title, type: "Horizontal" });
    return JSON.stringify(out);
}

function getUrlList(slug, filtersJson) {
    var page = _page(filtersJson);
    var u = _abs(slug || SECTIONS[0].slug);
    return page > 1 ? u + (u.indexOf("?") >= 0 ? "&" : "?") + "page=" + page : u;
}

function getUrlSearch(keyword, filtersJson) {
    var page = _page(filtersJson);
    var u = BASEURL + "/tim-truyen?q=" + encodeURIComponent(keyword || "");
    return page > 1 ? u + "&page=" + page : u;
}

function _storySlug(s) {
    s = String(s || "").split("|")[0];
    var m = s.match(/\/truyen-sex\/([^\/?#]+)/);
    if (m) return m[1];
    return s.replace(/^\/+|\/+$/g, "").split("/")[0];
}

function getUrlDetail(slug) {
    return BASEURL + "/truyen-sex/" + _storySlug(slug) + "/phan-1";
}

function parseListResponse(html, apiUrl) {
    try {
        var items = [], seen = {};
        var blocks = String(html).split('<div class="noibat">');
        for (var i = 1; i < blocks.length; i++) {
            var b = blocks[i].substring(0, 3000);
            var m = b.match(/<a[^>]+href="[^"]*\/truyen-sex\/([^"\/?#]+)[^"]*"[^>]*>[\s\S]*?<strong>([\s\S]*?)<\/strong>/);
            if (!m || seen[m[1]]) continue;
            seen[m[1]] = true;
            var title = _strip(m[2]);
            var upd = (b.match(/\(Update\s*([^)]+)\)/i) || [])[1] || "";
            var desc = (b.match(/<em>([\s\S]*?)<\/em>/) || [])[1] || "";
            items.push({ id: m[1], title: title, posterUrl: _cover(title), description: _short(desc), quality: _strip(upd) });
        }
        var cur = _pageFromUrl(apiUrl);
        _log("truyensexvn list → " + items.length);
        return _listResult(items, cur, _maxPage(html));
    } catch (e) {
        _log("parseListResponse err: " + e);
        return _listResult([], 1, 1);
    }
}

function _readComic(html) {
    var m = String(html).match(/<script[^>]+id="readComic"[^>]*>([\s\S]*?)<\/script>/);
    try { return m ? JSON.parse(m[1]) : {}; } catch (e) { return {}; }
}

function parseMovieDetail(html, apiUrl) {
    try {
        var rc = _readComic(html);
        var slug = rc.slug || _storySlug(apiUrl);
        var title = _strip(rc.name) || slug;
        var total = parseInt(rc.count, 10) || _maxPage(html, /\/phan-(\d+)"/g) || 1;
        var cats = [];
        if (rc.cats) for (var c = 0; c < rc.cats.length; c++) cats.push(rc.cats[c].name);
        var chapters = [];
        for (var n = 1; n <= total; n++) {
            chapters.push({ id: BASEURL + "/truyen-sex/" + slug + "/phan-" + n, url: BASEURL + "/truyen-sex/" + slug + "/phan-" + n, name: "Phần " + n, slug: "chuong-" + n });
        }
        return _detailResult(slug, title, _short(rc.des || _metaContent(html, "og:description"), 600), chapters,
            { category: cats.join(", ") }, BASEURL + "/truyen-sex/" + slug + "/phan-1");
    } catch (e) {
        _log("parseMovieDetail err: " + e);
        return JSON.stringify({});
    }
}

function parseChapterPageResponse(html, url) {
    try { return JSON.stringify(JSON.parse(parseMovieDetail(html, url)).servers[0].episodes); }
    catch (e) { return JSON.stringify([]); }
}

function parseDetailResponse(html) {
    var s = String(html);
    var i = s.indexOf('id="content"');
    if (i >= 0) s = s.substring(i);
    var p = s.indexOf('class="phdr"');
    if (p >= 0) s = s.substring(s.indexOf("</div>", p) + 6);
    var e = s.indexOf('<div style="text-align: center;">');
    if (e < 0) e = s.indexOf('class="bai-viet-box"');
    if (e > 0) s = s.substring(0, e);
    return _contentResult(s);
}
