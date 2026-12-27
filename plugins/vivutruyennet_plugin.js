/* ═══════════════════════════════════════════════════════════════
   VIVUTRUYEN.NET PLUGIN — VAAPP NOVEL
   Site: https://vivutruyen.net
   ═══════════════════════════════════════════════════════════════ */

var BASEURL = "https://vivutruyen.net";
var VERSION = "1.0.0";
var SECTIONS = [
    {
        "slug": "/moi-cap-nhat",
        "title": "Mới cập nhật"
    },
    {
        "slug": "/moi-nhat",
        "title": "Mới nhất"
    },
    {
        "slug": "/xem-nhieu",
        "title": "Xem nhiều"
    },
    {
        "slug": "/de-cu",
        "title": "Đề cử"
    },
    {
        "slug": "/full",
        "title": "Hoàn thành"
    },
    {
        "slug": "/ngon-tinh",
        "title": "Ngôn Tình"
    },
    {
        "slug": "/co-dai",
        "title": "Cổ Đại"
    },
    {
        "slug": "/hien-dai",
        "title": "Hiện Đại"
    },
    {
        "slug": "/trong-sinh",
        "title": "Trọng Sinh"
    },
    {
        "slug": "/xuyen-khong",
        "title": "Xuyên Không"
    },
    {
        "slug": "/nguoc",
        "title": "Ngược"
    },
    {
        "slug": "/sung",
        "title": "Sủng"
    },
    {
        "slug": "/nu-cuong",
        "title": "Nữ Cường"
    },
    {
        "slug": "/cung-dau",
        "title": "Cung Đấu"
    },
    {
        "slug": "/gia-dau",
        "title": "Gia Đấu"
    },
    {
        "slug": "/drama",
        "title": "Drama"
    },
    {
        "slug": "/he-thong",
        "title": "Hệ Thống"
    },
    {
        "slug": "/truyen-teen",
        "title": "Truyện Teen"
    }
];

function getManifest() {
    return _manifest({ id: "vivutruyennet", name: "VivuTruyen.net", version: VERSION, description: "Truyện ngôn tình, cổ đại, trọng sinh, ngược - vivutruyen.net" });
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
   VIVUTRUYEN.NET (WordPress theme pntoday)
   List:   /<slug>/page/N/ → div.uk-cover-container: img[data-src], h3.de-cu-title,
           a.uk-position-cover[href=/<truyện>/]
   Detail: /<truyện>/ → h1 a.title-truyen, div.noi-dung, link /<truyện>/chuong-N
   Nội dung: div.reading ... div.chap-nav
   Search: /page/N/?s=
   ═══════════════════════════════════════════════════════════════ */
function getHomeSections() {
    var out = [];
    for (var i = 0; i < SECTIONS.length; i++) out.push({ slug: SECTIONS[i].slug, title: SECTIONS[i].title, type: "Horizontal" });
    return JSON.stringify(out);
}

function getUrlList(slug, filtersJson) {
    var page = _page(filtersJson);
    var u = _abs(slug || SECTIONS[0].slug).replace(/\/+$/, "") + "/";
    return page > 1 ? u + "page/" + page + "/" : u;
}

function getUrlSearch(keyword, filtersJson) {
    var page = _page(filtersJson);
    return BASEURL + (page > 1 ? "/page/" + page : "") + "/?s=" + encodeURIComponent(keyword || "");
}

function _storySlug(s) {
    s = String(s || "").split("|")[0].replace(BASEURL, "").replace(/^\/+/, "");
    return s.split(/[\/?#]/)[0];
}

function getUrlDetail(slug) {
    return BASEURL + "/" + _storySlug(slug) + "/";
}

function parseListResponse(html, apiUrl) {
    try {
        var items = [], seen = {};
        var blocks = String(html).split(/<div[^>]+class="uk-cover-container\b/);
        for (var i = 1; i < blocks.length; i++) {
            var b = blocks[i];
            var a = b.match(/class="uk-position-cover"\s+href="([^"]+)"/);
            if (!a) continue;
            var slug = _storySlug(a[1]);
            if (!slug || seen[slug]) continue;
            seen[slug] = true;
            var t = b.match(/<h3[^>]*class="de-cu-title"[^>]*>([\s\S]*?)(?:<div|<\/h3>)/);
            var title = t ? _strip(t[1]) : slug;
            var img = (b.match(/<img[^>]+data-src="([^"]+)"/) || [])[1] || "";
            var chap = (b.match(/<span class="chap-text"><span>([^<]+)<\/span>/) || [])[1] || "";
            var full = /trang_thai_full/.test(b.split("</h3>")[0]) ? "Full" : "";
            items.push({ id: slug, title: title, posterUrl: img ? _abs(img) : _cover(title), quality: full, episode_current: _strip(chap) });
        }
        var m = String(apiUrl || "").match(/\/page\/(\d+)/);
        var cur = m ? parseInt(m[1], 10) : 1;
        _log("vivutruyen.net list → " + items.length);
        return _listResult(items, cur, _maxPage(html, /\/page\/(\d+)\//g));
    } catch (e) {
        _log("parseListResponse err: " + e);
        return _listResult([], 1, 1);
    }
}

function parseMovieDetail(html, apiUrl) {
    try {
        var s = String(html);
        var slug = _storySlug(apiUrl);
        var title = _strip((s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]) || _metaContent(s, "og:title").replace(/\s*-\s*vivutruyen.*$/i, "") || slug;
        var poster = _metaContent(s, "og:image") || _cover(title);
        var desc = (s.match(/<div class="noi-dung">([\s\S]*?)<\/div>/) || [])[1] || _metaContent(s, "og:description");
        var info = (s.match(/class="info-truyen[^"]*"[^>]*>([\s\S]*?)<\/ul>/) || [])[1] || "";
        var author = _strip((info.match(/Tác giả:<\/b>([\s\S]*?)<\/li>/) || [])[1]);
        var cats = _strip((info.match(/Thể Loại:<\/b>([\s\S]*?)<\/li>/i) || [])[1]);
        var status = _strip((info.match(/Trạng Thái:<\/b>([\s\S]*?)<\/li>/i) || [])[1]);
        var chapters = [], seen = {}, m;
        var re = /<a[^>]+class="chap-title"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
        while ((m = re.exec(s)) !== null) {
            var u = _abs(m[1]);
            if (seen[u]) continue;
            seen[u] = true;
            var n = parseInt((u.match(/\/chuong-(\d+)/) || [])[1], 10) || (chapters.length + 1);
            var c = _chapter(u, n, _strip(m[2]).replace(/:\s*$/, ""));
            c._n = n;
            chapters.push(c);
        }
        chapters.sort(function (a, b) { return a._n - b._n; });
        for (var k = 0; k < chapters.length; k++) delete chapters[k]._n;
        if (!chapters.length) {
            var f = (s.match(/id="first_chap"\s+href="([^"]+)"/) || [])[1];
            chapters.push(_chapter(f ? _abs(f) : BASEURL + "/" + slug + "/chuong-1", 1, "Đọc ngay"));
        }
        var r = JSON.parse(_detailResult(slug, title, _short(desc, 800), chapters, { category: cats, author: author }, BASEURL + "/" + slug + "/"));
        r.posterUrl = poster; r.backdropUrl = poster;
        if (status) r.status = status + " · " + chapters.length + " chương";
        return JSON.stringify(r);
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
    var i = s.indexOf('class="uk-width-1-1 reading"');
    if (i < 0) i = s.indexOf(' reading"');
    if (i < 0) return _contentResult("");
    s = s.substring(s.indexOf(">", i) + 1);
    var e = s.indexOf('<div class="chap-nav');
    if (e > 0) s = s.substring(0, e);
    s = s.replace(/<\/?div[^>]*>/gi, "");
    return _contentResult(s);
}
