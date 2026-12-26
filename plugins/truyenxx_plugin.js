/* ═══════════════════════════════════════════════════════════════
   TRUYENXX PLUGIN — VAAPP NOVEL
   Site: https://truyenxx.org
   ═══════════════════════════════════════════════════════════════ */

var BASEURL = "https://truyenxx.org";
var VERSION = "1.0.0";
var SECTIONS = [
    {
        "slug": "/danh-sach/truyen-moi",
        "title": "Truyện mới"
    },
    {
        "slug": "/danh-sach/truyen-sex-hay",
        "title": "Truyện sex hay"
    },
    {
        "slug": "/phan-loai/truyen-sex-dai-tap",
        "title": "Truyện dài tập"
    },
    {
        "slug": "/phan-loai/truyen-sex-ngan",
        "title": "Truyện ngắn"
    },
    {
        "slug": "/phan-loai/truyen-sex-audio",
        "title": "Truyện audio"
    },
    {
        "slug": "/the-loai/truyen-loan-luan",
        "title": "Loạn luân"
    },
    {
        "slug": "/the-loai/truyen-sex-ngoai-tinh",
        "title": "Ngoại tình"
    },
    {
        "slug": "/the-loai/truyen-vung-trom",
        "title": "Vụng trộm"
    },
    {
        "slug": "/the-loai/truyen-sex-hoc-sinh",
        "title": "Học sinh"
    },
    {
        "slug": "/the-loai/du-may-bay",
        "title": "Máy bay"
    },
    {
        "slug": "/the-loai/du-tap-the",
        "title": "Tập thể"
    },
    {
        "slug": "/the-loai/truyen-sex-hiep-dam",
        "title": "Hiếp dâm"
    },
    {
        "slug": "/the-loai/truyen-sex-pha-trinh",
        "title": "Phá trinh"
    },
    {
        "slug": "/the-loai/truyen-sex-co-that",
        "title": "Có thật"
    },
    {
        "slug": "/the-loai/truyen-sex-bao-dam",
        "title": "Bạo dâm"
    },
    {
        "slug": "/the-loai/truyen-sex-bien-thai",
        "title": "Biến thái"
    },
    {
        "slug": "/the-loai/tam-su-ban-doc",
        "title": "Tâm sự bạn đọc"
    },
    {
        "slug": "/the-loai/truyen-nguoi-lon",
        "title": "Người lớn"
    },
    {
        "slug": "/the-loai/truyen-dam-my",
        "title": "Đam mỹ"
    },
    {
        "slug": "/the-loai/truyen-gay",
        "title": "Gay"
    }
];

function getManifest() {
    return _manifest({ id: "truyenxx", name: "TruyenXX", version: VERSION, description: "Truyện sex dài tập, truyện ngắn, truyện audio - truyenxx.org" });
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
   ENGINE "story-row" (truyenxx.org / truyenheo.com)
   List:    <article class="story-row ..."> → h3.story-row-title a[href=/truyen/<slug>]
   Detail:  /truyen/<slug>  (= chương 1), số chương ở data-total / data-chapter-count
   Chương:  /truyen/<slug>/chuong-N, nội dung trong <article class="chapter-content">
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
    var u = BASEURL + "/tim-kiem?q=" + encodeURIComponent(keyword || "");
    return page > 1 ? u + "&page=" + page : u;
}

function _storySlug(s) {
    s = String(s || "").split("|")[0];
    var m = s.match(/\/truyen\/([^\/?#]+)/);
    if (m) return m[1];
    return s.replace(/^\/+|\/+$/g, "").split("/")[0];
}

function getUrlDetail(slug) {
    return BASEURL + "/truyen/" + _storySlug(slug);
}

function parseListResponse(html, apiUrl) {
    try {
        var items = [], seen = {};
        var blocks = String(html).split(/<article[^>]+class="story-row\b/);
        for (var i = 1; i < blocks.length; i++) {
            var b = blocks[i].split("</article>")[0];
            var m = b.match(/<h3[^>]*class="story-row-title[^"]*"[^>]*>\s*<a[^>]+href="([^"]*\/truyen\/([^"\/?#]+))"[^>]*>([\s\S]*?)<\/a>/);
            if (!m || seen[m[2]]) continue;
            seen[m[2]] = true;
            var title = _strip(m[3]);
            var desc = (b.match(/<p[^>]*class="story-row-desc[^"]*"[^>]*>([\s\S]*?)<\/p>/) || [])[1] || "";
            var chap = (_strip(b).match(/(\d+)\s*chương/i) || [])[1];
            var label = (b.match(/class="label label-[a-z]+"[^>]*>([^<]+)/) || [])[1] || "";
            items.push({
                id: m[2],
                title: title,
                posterUrl: _cover(title),
                description: _short(desc),
                quality: chap ? chap + " chương" : "",
                episode_current: _strip(label)
            });
        }
        var cur = _pageFromUrl(apiUrl);
        _log("story list → " + items.length);
        return _listResult(items, cur, _maxPage(html));
    } catch (e) {
        _log("parseListResponse err: " + e);
        return _listResult([], 1, 1);
    }
}

function parseMovieDetail(html, apiUrl) {
    try {
        var slug = (html.match(/data-(?:story-)?slug="([^"]+)"/) || [])[1] || _storySlug(apiUrl);
        var title = _strip((html.match(/<h1[^>]*class="ch-story"[^>]*>([\s\S]*?)<\/h1>/) || [])[1]) ||
                    _metaContent(html, "og:title").replace(/\s*[-|–].*$/, "") || slug;
        var total = parseInt((html.match(/data-(?:total|chapter-count)="(\d+)"/) || [])[1], 10) || 1;
        var desc = _metaContent(html, "og:description");
        var genres = [], gm, gre = /<a[^>]+href="\/the-loai\/[^"]+"[^>]*>([^<]+)<\/a>/g;
        var head = (html.match(/class="ch-genres"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || "";
        while ((gm = gre.exec(head)) !== null) genres.push(_strip(gm[1]));
        var chapters = [];
        for (var n = 1; n <= total; n++) chapters.push(_chapter(BASEURL + "/truyen/" + slug + "/chuong-" + n, n));
        return _detailResult(slug, title, desc, chapters, { category: genres.join(", ") }, BASEURL + "/truyen/" + slug);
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
    var m = String(html).match(/<article[^>]+class="chapter-content"[^>]*>([\s\S]*?)<\/article>/);
    var h = m ? m[1] : "";
    /* Truyện audio: không có chữ, chỉ có file mp3 */
    var a = String(html).match(/<audio[^>]+src="([^"]+)"/);
    if (a) h = '<p><audio controls preload="none" src="' + _abs(a[1]) + '"></audio></p>' +
               '<p>Truyện audio: ' + _abs(a[1]) + '</p>' + h;
    return _contentResult(h);
}
