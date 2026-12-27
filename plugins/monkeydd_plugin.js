/* ═══════════════════════════════════════════════════════════════
   MONKEYDD PLUGIN — VAAPP NOVEL
   Site: https://monkeydd.com
   ═══════════════════════════════════════════════════════════════ */

var BASEURL = "https://monkeydd.com";
var VERSION = "1.0.0";
var SECTIONS = [
    {
        "slug": "/truyen-moi.html",
        "title": "Truyện mới"
    },
    {
        "slug": "/truyen-hoan-thanh.html",
        "title": "Hoàn thành"
    },
    {
        "slug": "/truyen-sang-tac.html",
        "title": "Sáng tác"
    },
    {
        "slug": "/the-loai/ngon-tinh.html",
        "title": "Ngôn Tình"
    },
    {
        "slug": "/the-loai/co-dai.html",
        "title": "Cổ Đại"
    },
    {
        "slug": "/the-loai/hien-dai.html",
        "title": "Hiện Đại"
    },
    {
        "slug": "/the-loai/trong-sinh.html",
        "title": "Trọng Sinh"
    },
    {
        "slug": "/the-loai/xuyen-khong.html",
        "title": "Xuyên Không"
    },
    {
        "slug": "/the-loai/ngot.html",
        "title": "Ngọt"
    },
    {
        "slug": "/the-loai/nguoc-luyen-tan-tam.html",
        "title": "Ngược"
    },
    {
        "slug": "/the-loai/dam-my.html",
        "title": "Đam Mỹ"
    },
    {
        "slug": "/the-loai/bach-hop.html",
        "title": "Bách Hợp"
    },
    {
        "slug": "/the-loai/cung-dau.html",
        "title": "Cung Đấu"
    },
    {
        "slug": "/the-loai/gia-dau.html",
        "title": "Gia Đấu"
    },
    {
        "slug": "/the-loai/he-thong.html",
        "title": "Hệ Thống"
    },
    {
        "slug": "/the-loai/doan-van.html",
        "title": "Đoản Văn"
    },
    {
        "slug": "/the-loai/do-thi.html",
        "title": "Đô Thị"
    },
    {
        "slug": "/the-loai/hai-huoc.html",
        "title": "Hài Hước"
    },
    {
        "slug": "/the-loai/kinh-di.html",
        "title": "Kinh Dị"
    },
    {
        "slug": "/the-loai/hoc-duong.html",
        "title": "Học Đường"
    }
];

function getManifest() {
    return _manifest({ id: "monkeydd", name: "MonkeyDD", version: VERSION, description: "Truyện chữ ngôn tình, đam mỹ, cổ đại do các nhóm dịch - monkeydd.com" });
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
   MONKEYDD.COM
   List:   /<slug>.html?page=N → div.card: img[data-src], h3.story-item-title, a[href=/<truyện>.html]
   Detail: /<truyện>.html → og:title/og:image, Tác giả, div.list-chapters a[href=/<truyện>/chuong-N.html]
   Nội dung: #chapter-content-render. Chữ bị giấu trong <span class="x-<md5>"></span>,
             chữ thật nằm trong CSS .x-<md5>:before { content: "..." } của chính trang.
   Search: /tim-kiem?keyword=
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
    var u = BASEURL + "/tim-kiem?keyword=" + encodeURIComponent(keyword || "");
    return page > 1 ? u + "&page=" + page : u;
}

function _storySlug(s) {
    s = String(s || "").split("|")[0].replace(/^https?:\/\/[^\/]+/, "").replace(/^\/+/, "");
    return s.split(/[\/?#]/)[0].replace(/\.html$/, "");
}

function getUrlDetail(slug) {
    return BASEURL + "/" + _storySlug(slug) + ".html";
}

function parseListResponse(html, apiUrl) {
    try {
        var items = [], seen = {};
        var blocks = String(html).split(/<div class="card">/);
        for (var i = 1; i < blocks.length; i++) {
            var b = blocks[i];
            var t = b.match(/<a href="[^"]*\/([a-z0-9-]+)\.html">\s*<h3[^>]*story-item-title[^>]*>([\s\S]*?)<\/h3>/);
            if (!t || seen[t[1]]) continue;
            seen[t[1]] = true;
            var title = _strip(t[2]);
            var img = (b.match(/data-src="([^"]+)"/) || [])[1] || "";
            var chap = _strip((b.match(/<span class="chapter[^"]*">([\s\S]*?)<\/span>/) || [])[1]);
            items.push({ id: t[1], title: title, posterUrl: img || _cover(title), episode_current: chap, quality: /is-full/.test(b) ? "Full" : "" });
        }
        var cur = _pageFromUrl(apiUrl);
        _log("monkeydd list → " + items.length);
        return _listResult(items, cur, _maxPage(html));
    } catch (e) {
        _log("parseListResponse err: " + e);
        return _listResult([], 1, 1);
    }
}

function parseMovieDetail(html, apiUrl) {
    try {
        var s = String(html);
        var slug = _storySlug(apiUrl);
        var title = _metaContent(s, "og:title") || slug;
        var poster = _metaContent(s, "og:image") || _cover(title);
        var author = _strip((s.match(/<dt[^>]*>Tác giả<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/) || [])[1]);
        var catBlock = (s.match(/<dt[^>]*>Thể loại<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/) || [])[1] || "";
        var cats = [], cm, cre = /class='cate-item'[^>]*>([\s\S]*?)<\/a>/g;
        while ((cm = cre.exec(catBlock)) !== null) cats.push(_strip(cm[1]));
        var desc = (s.match(/<div[^>]+class="[^"]*story-detail-info[^"]*"[^>]*>([\s\S]*?)<\/div>/) || [])[1] || _metaContent(s, "og:description");
        var list = s.indexOf("list-chapters");
        var part = list > 0 ? s.substring(list) : s;
        var chapters = [], seen = {}, m;
        var re = new RegExp('href="([^"]*/' + slug.replace(/-/g, "\\-") + '/chuong-(\\d+)[^"]*\\.html)"[^>]*>([\\s\\S]*?)</a>', "g");
        while ((m = re.exec(part)) !== null) {
            var u = _abs(m[1]);
            if (seen[u]) continue;
            seen[u] = true;
            var n = parseInt(m[2], 10), nm = _strip(m[3]);
            var c = _chapter(u, n, /chương/i.test(nm) ? nm : "Chương " + n);
            c._n = n;
            chapters.push(c);
        }
        chapters.sort(function (a, b) { return a._n - b._n; });
        for (var k = 0; k < chapters.length; k++) delete chapters[k]._n;
        if (!chapters.length) chapters.push(_chapter(BASEURL + "/" + slug + "/chuong-1.html", 1));
        var r = JSON.parse(_detailResult(slug, title, _short(desc, 800), chapters, { category: cats.join(", "), author: author }, getUrlDetail(slug)));
        r.posterUrl = poster; r.backdropUrl = poster;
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

var _ENT = {AElig:198,Aacute:193,Acirc:194,Agrave:192,Aring:197,Atilde:195,Auml:196,Ccedil:199,ETH:208,Eacute:201,Ecirc:202,Egrave:200,Euml:203,Iacute:205,Icirc:206,Igrave:204,Iuml:207,Ntilde:209,OElig:338,Oacute:211,Ocirc:212,Ograve:210,Oslash:216,Otilde:213,Ouml:214,Scaron:352,THORN:222,Uacute:218,Ucirc:219,Ugrave:217,Uuml:220,Yacute:221,Yuml:376,aacute:225,acirc:226,aelig:230,agrave:224,aring:229,atilde:227,auml:228,ccedil:231,divide:247,eacute:233,ecirc:234,egrave:232,eth:240,euml:235,fnof:402,hellip:8230,iacute:237,icirc:238,igrave:236,iuml:239,ldquo:8220,lsquo:8216,mdash:8212,ndash:8211,ntilde:241,oacute:243,ocirc:244,oelig:339,ograve:242,oslash:248,otilde:245,ouml:246,rdquo:8221,rsquo:8217,scaron:353,szlig:223,thorn:254,times:215,uacute:250,ucirc:251,ugrave:249,uuml:252,yacute:253,yuml:255};
function _decNamed(s) {
    return String(s).replace(/&([a-zA-Z]+);/g, function (x, n) { return _ENT[n] ? String.fromCharCode(_ENT[n]) : x; });
}

function parseDetailResponse(html) {
    var s = String(html);
    /* bảng giải mã chữ ẩn: .x-<md5>:before { content: "chữ"; } */
    var map = {}, m, re = /\.([a-z]-[0-9a-f]{32}):before\s*\{\s*content:\s*"([^"]*)"/g;
    while ((m = re.exec(s)) !== null) map[m[1]] = m[2];
    var i = s.indexOf('id="chapter-content-render"');
    if (i < 0) return _contentResult("");
    s = s.substring(s.indexOf(">", i) + 1);
    /* chương "mời click Shopee": nội dung thật nằm trong div.actac (ẩn) */
    var a = s.indexOf('<div class="actac"');
    if (a >= 0) s = s.substring(s.indexOf(">", a) + 1);
    var e = s.indexOf('<div class="my-4">');
    var e2 = s.indexOf('<div class="chapter-footer');
    if (e < 0 || (e2 > 0 && e2 < e)) e = e2;
    if (e > 0) s = s.substring(0, e);
    s = s.replace(/<\/?div[^>]*>/gi, "");
    s = s.replace(/<!DOCTYPE[^>]*>/i, "")
        .replace(/<span class="([a-z]-[0-9a-f]{32})"><\/span>/g, function (x, c) { return map[c] !== undefined ? map[c] : ""; });
    return _contentResult(_decNamed(_dec(s)));
}
