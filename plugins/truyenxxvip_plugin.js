/* ═══════════════════════════════════════════════════════════════
   TRUYENXX.VIP PLUGIN — VAAPP NOVEL
   Site: https://truyenxx.vip
   ═══════════════════════════════════════════════════════════════ */

var BASEURL = "https://truyenxx.vip";
var VERSION = "1.0.0";
var WP_CATS = "";
var WP_EXCLUDE = "";
var SECTIONS = [
    {
        "slug": "",
        "title": "Mới nhất"
    },
    {
        "slug": "5",
        "title": "Truyện dài tập"
    },
    {
        "slug": "1",
        "title": "Truyện ngắn"
    },
    {
        "slug": "15",
        "title": "Có thật"
    },
    {
        "slug": "9",
        "title": "Loạn luân"
    },
    {
        "slug": "16",
        "title": "Ngoại tình"
    },
    {
        "slug": "7",
        "title": "Đụ máy bay"
    },
    {
        "slug": "8",
        "title": "Học sinh"
    },
    {
        "slug": "17",
        "title": "Hiếp dâm"
    },
    {
        "slug": "12",
        "title": "Phá trinh"
    },
    {
        "slug": "13",
        "title": "Tập thể"
    },
    {
        "slug": "11",
        "title": "Nô lệ"
    },
    {
        "slug": "14",
        "title": "Thủ dâm"
    },
    {
        "slug": "6",
        "title": "Đụ lỗ đít"
    },
    {
        "slug": "10",
        "title": "Thú"
    },
    {
        "slug": "20",
        "title": "Tâm sự"
    },
    {
        "slug": "3",
        "title": "Truyện audio"
    },
    {
        "slug": "4",
        "title": "Nghe truyện người lớn"
    }
];

function getManifest() {
    return _manifest({ id: "truyenxxvip", name: "TruyenXX.vip", version: VERSION, description: "Truyện sex ngắn, dài tập, có thật - truyenxx.vip" });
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
   WORDPRESS REST API
   List:   /wp-json/wp/v2/posts?categories=ID&page=N&per_page=20
   Detail: /wp-json/wp/v2/posts?slug=SLUG  (1 bài = 1 chương "Đọc ngay")
   Biến cần có: BASEURL, WP_CATS (danh sách id chuyên mục truyện chữ, "" = tất cả),
                WP_EXCLUDE (id chuyên mục bỏ qua khi lấy tất cả),
                SECTIONS [{slug: "<catId>", title}]
   ═══════════════════════════════════════════════════════════════ */
var PER_PAGE = 20;
var WP_API = BASEURL + "/wp-json/wp/v2/posts";
var WP_LIST_FIELDS = "&_fields=id,slug,title,excerpt";

function getHomeSections() {
    var out = [];
    for (var i = 0; i < SECTIONS.length; i++) {
        out.push({ slug: SECTIONS[i].slug, title: SECTIONS[i].title, type: "Horizontal" });
    }
    return JSON.stringify(out);
}

function getUrlList(slug, filtersJson) {
    var page = _page(filtersJson);
    var cat = String(slug || "").replace(/[^0-9,]/g, "") || WP_CATS;
    var u = WP_API + "?per_page=" + PER_PAGE + "&page=" + page;
    if (cat) u += "&categories=" + cat;
    else if (WP_EXCLUDE) u += "&categories_exclude=" + WP_EXCLUDE;
    return u + WP_LIST_FIELDS;
}

function getUrlSearch(keyword, filtersJson) {
    var page = _page(filtersJson);
    var u = WP_API + "?per_page=" + PER_PAGE + "&page=" + page + "&search=" + encodeURIComponent(keyword || "");
    if (WP_CATS) u += "&categories=" + WP_CATS;
    else if (WP_EXCLUDE) u += "&categories_exclude=" + WP_EXCLUDE;
    return u + WP_LIST_FIELDS;
}

function getUrlDetail(slug, datasend) {
    var s = String(slug || "").split("|")[0];
    if (s.indexOf("http") === 0) {
        s = s.replace(/^https?:\/\/[^\/]+/, "").replace(/^\/+|\/+$/g, "").split("/").pop();
    }
    return WP_API + "?slug=" + encodeURIComponent(s) + "&_fields=id,slug,title,content,excerpt,link";
}

function _wpJson(html) {
    try {
        var j = JSON.parse(html);
        return Object.prototype.toString.call(j) === "[object Array]" ? j : [];
    } catch (e) { return []; }
}

function parseListResponse(html, apiUrl) {
    try {
        var arr = _wpJson(html);
        var items = [];
        for (var i = 0; i < arr.length; i++) {
            var p = arr[i];
            var title = _strip(p.title && p.title.rendered);
            if (!p.slug || !title) continue;
            items.push({
                id: p.slug,
                title: title,
                posterUrl: _cover(title),
                description: _short(p.excerpt && p.excerpt.rendered)
            });
        }
        var cur = _pageFromUrl(apiUrl);
        /* REST chỉ trả tổng trang qua header → đủ PER_PAGE bài thì coi như còn trang sau */
        var total = arr.length >= PER_PAGE ? cur + 1 : cur;
        _log("WP list → " + items.length + " items, page " + cur);
        return _listResult(items, cur, total);
    } catch (e) {
        _log("parseListResponse err: " + e);
        return _listResult([], 1, 1);
    }
}

function parseMovieDetail(html, apiUrl) {
    try {
        var p = _wpJson(html)[0] || {};
        var title = _strip(p.title && p.title.rendered) || "Truyện";
        var slug = p.slug || "";
        var url = WP_API + "?slug=" + encodeURIComponent(slug) + "&_fields=content";
        return _detailResult(slug, title, _short(p.excerpt && p.excerpt.rendered, 400),
            [_chapter(url, 1, "Đọc ngay")]);
    } catch (e) {
        _log("parseMovieDetail err: " + e);
        return JSON.stringify({});
    }
}

function parseChapterPageResponse(html, url) {
    try { return JSON.stringify(JSON.parse(parseMovieDetail(html, url)).servers[0].episodes); }
    catch (e) { return JSON.stringify([]); }
}

function parseDetailResponse(html, apiUrl) {
    try {
        var p = _wpJson(html)[0];
        var h = p && p.content ? p.content.rendered : "";
        if (!h) {
            var m = String(html).match(/<div[^>]+class="[^"]*entry-content[^"]*"[^>]*>([\s\S]*?)<\/article>/i);
            if (m) h = m[1];
        }
        return _contentResult(h);
    } catch (e) {
        return _contentResult("");
    }
}
