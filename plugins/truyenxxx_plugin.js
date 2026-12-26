/* ═══════════════════════════════════════════════════════════════
   TRUYEN.XXX PLUGIN — VAAPP NOVEL
   Site: https://truyen.xxx
   ═══════════════════════════════════════════════════════════════ */

var BASEURL = "https://truyen.xxx";
var VERSION = "1.0.0";
var SECTIONS = [
    {
        "slug": "/truyen-hot",
        "title": "Truyện hot"
    },
    {
        "slug": "/truyen-hoan-thanh",
        "title": "Hoàn thành"
    },
    {
        "slug": "/the-loai/loan-luan",
        "title": "Loạn luân"
    },
    {
        "slug": "/the-loai/ngoai-tinh",
        "title": "Ngoại tình"
    },
    {
        "slug": "/the-loai/vung-trom",
        "title": "Vụng trộm"
    },
    {
        "slug": "/the-loai/cam-sung-ntr",
        "title": "Cắm sừng NTR"
    },
    {
        "slug": "/the-loai/tap-the",
        "title": "Tập thể"
    },
    {
        "slug": "/the-loai/cuong-ep",
        "title": "Cưỡng ép"
    },
    {
        "slug": "/the-loai/bao-dam",
        "title": "Bạo dâm"
    },
    {
        "slug": "/the-loai/cong-so",
        "title": "Công sở"
    },
    {
        "slug": "/the-loai/co-trang",
        "title": "Cổ trang"
    },
    {
        "slug": "/the-loai/tuong-tuong",
        "title": "Tưởng tượng"
    },
    {
        "slug": "/the-loai/truyen-sex-ngan",
        "title": "Truyện ngắn"
    },
    {
        "slug": "/the-loai/truyen-nguoi-lon",
        "title": "Người lớn"
    },
    {
        "slug": "/the-loai/dam-my",
        "title": "Đam mỹ"
    },
    {
        "slug": "/the-loai/truyen-gay",
        "title": "Gay"
    },
    {
        "slug": "/the-loai/truyen-les",
        "title": "Les"
    }
];

function getManifest() {
    return _manifest({ id: "truyenxxx", name: "Truyen.XXX", version: VERSION, description: "Truyện người lớn, truyện sex dài tập - truyen.xxx" });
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
   TRUYEN.XXX
   List:   /the-loai/<slug>?page=N → <article class="row ..."> h3 a.stl[href=/truyen/<slug>]
   Detail: /truyen/<slug> (= chương 1). Truyện nhiều chương có <ol class="toc">
           với /truyen/<slug>/chuong-N; không có toc → 1 chương = trang detail
   Nội dung: <div class="txt" id="txt"> ... </article>
   Search: /tim-kiem?q=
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
        var blocks = String(html).split(/<article[^>]+class="row\b/);
        for (var i = 1; i < blocks.length; i++) {
            var b = blocks[i].split("</article>")[0];
            var m = b.match(/<h3[^>]*>[\s\S]*?<a[^>]+href="[^"]*\/truyen\/([^"\/?#]+)"[^>]*>([\s\S]*?)<\/a>/);
            if (!m || seen[m[1]]) continue;
            seen[m[1]] = true;
            var title = _strip(m[2]);
            var chap = (_strip(b).match(/(\d+)\s*chương/i) || [])[1];
            var desc = (b.match(/<p>([\s\S]*?)<\/p>/) || [])[1] || "";
            items.push({ id: m[1], title: title, posterUrl: _cover(title), description: _short(desc), quality: chap ? chap + " chương" : "" });
        }
        var cur = _pageFromUrl(apiUrl);
        _log("truyen.xxx list → " + items.length);
        return _listResult(items, cur, _maxPage(html));
    } catch (e) {
        _log("parseListResponse err: " + e);
        return _listResult([], 1, 1);
    }
}

function _ldBook(html) {
    var re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, m;
    while ((m = re.exec(html)) !== null) {
        try { var j = JSON.parse(m[1]); if (j["@type"] === "Book") return j; } catch (e) {}
    }
    return {};
}

function parseMovieDetail(html, apiUrl) {
    try {
        var slug = _storySlug(apiUrl);
        var book = _ldBook(html);
        var title = _strip(book.name) || _metaContent(html, "og:title").replace(/\s*[-|–].*$/, "") || slug;
        var author = book.author ? _strip(book.author.name) : "";
        var chapters = [], seen = {};
        var toc = (html.match(/<ol class="toc"[^>]*>([\s\S]*?)<\/ol>/) || [])[1] || "";
        var re = /<a[^>]+href="([^"]*\/truyen\/[^"\/]+\/chuong-(\d+))"[^>]*>([\s\S]*?)<\/a>/g, m;
        while ((m = re.exec(toc)) !== null) {
            if (seen[m[2]]) continue;
            seen[m[2]] = true;
            var nm = _strip((m[3].match(/<span>([\s\S]*?)<\/span>/) || [])[1] || m[3]);
            chapters.push(_chapter(_abs(m[1]), parseInt(m[2], 10), nm));
        }
        chapters.sort(function (a, b) { return parseInt(a.slug.substring(7), 10) - parseInt(b.slug.substring(7), 10); });
        if (!chapters.length) chapters.push(_chapter(BASEURL + "/truyen/" + slug, 1, "Đọc ngay"));
        return _detailResult(slug, title, _short(book.description || _metaContent(html, "og:description"), 600), chapters,
            { category: book.keywords || "", author: author }, BASEURL + "/truyen/" + slug);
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
    var i = s.indexOf('id="txt"');
    if (i < 0) return _contentResult("");
    s = s.substring(s.indexOf(">", i) + 1);
    var e = s.indexOf("</article>");
    if (e > 0) s = s.substring(0, e);
    /* bỏ khối quảng cáo chèn giữa bài */
    s = s.replace(/<div[^>]*class="[^"]*ad[^"]*"[^>]*>[\s\S]*?<\/div>/gi, "").replace(/<\/?div[^>]*>/gi, "");
    return _contentResult(s);
}
