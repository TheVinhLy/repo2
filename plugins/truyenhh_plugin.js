/* ═══════════════════════════════════════════════════════════════
   TRUYENHH PLUGIN — VAAPP NOVEL
   Site: https://truyenhh.com
   ═══════════════════════════════════════════════════════════════ */

var BASEURL = "https://truyenhh.com";
var VERSION = "1.0.0";
var SECTIONS = [
    {
        "slug": "/tinh-trang/hoan-thanh",
        "title": "Hoàn thành"
    },
    {
        "slug": "/the-loai/ngon-tinh",
        "title": "Ngôn Tình"
    },
    {
        "slug": "/the-loai/tien-hiep",
        "title": "Tiên Hiệp"
    },
    {
        "slug": "/the-loai/huyen-huyen",
        "title": "Huyền Huyễn"
    },
    {
        "slug": "/the-loai/do-thi",
        "title": "Đô Thị"
    },
    {
        "slug": "/the-loai/kiem-hiep",
        "title": "Kiếm Hiệp"
    },
    {
        "slug": "/the-loai/co-dai",
        "title": "Cổ Đại"
    },
    {
        "slug": "/the-loai/hien-dai",
        "title": "Hiện Đại"
    },
    {
        "slug": "/the-loai/trong-sinh",
        "title": "Trọng Sinh"
    },
    {
        "slug": "/the-loai/xuyen-khong",
        "title": "Xuyên Không"
    },
    {
        "slug": "/the-loai/he-thong",
        "title": "Hệ Thống"
    },
    {
        "slug": "/the-loai/dam-my",
        "title": "Đam Mỹ"
    },
    {
        "slug": "/the-loai/bach-hop",
        "title": "Bách Hợp"
    },
    {
        "slug": "/the-loai/cung-dau",
        "title": "Cung Đấu"
    },
    {
        "slug": "/the-loai/hoc-duong",
        "title": "Học Đường"
    },
    {
        "slug": "/the-loai/kinh-di",
        "title": "Kinh Dị"
    },
    {
        "slug": "/the-loai/linh-di",
        "title": "Linh Dị"
    },
    {
        "slug": "/the-loai/di-gioi",
        "title": "Dị Giới"
    },
    {
        "slug": "/the-loai/doan-van",
        "title": "Đoản Văn"
    },
    {
        "slug": "/the-loai/light-novel",
        "title": "Light Novel"
    }
];

function getManifest() {
    return _manifest({ id: "truyenhh", name: "TruyenHH", version: VERSION, description: "Truyện chữ ngôn tình, tiên hiệp, đô thị, đam mỹ - truyenhh.com" });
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
   TRUYENHH.COM (WordPress theme truyenhh)
   List:   /the-loai/<slug>/page/N/ → div.truyen-col: img src, h3.truyen-col-title a[href=/truyen/<slug>/]
   Detail: /truyen/<slug>/ → div.truyen-detail[data-total], h1, Tác giả
           Danh sách chương 50/trang: /truyen/<slug>/?tc=N (slug chương không đều: chuong-2-1...)
   Nội dung: div.chuong-content ... div.reader-nav
   Search: /page/N/?s=
   ═══════════════════════════════════════════════════════════════ */
var HH_PER = 50;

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
    s = String(s || "").split("|")[0];
    var m = s.match(/\/truyen\/([^\/?#]+)/);
    if (m) return m[1];
    return s.replace(/^\/+|\/+$/g, "").split(/[\/?#]/)[0];
}

function getUrlDetail(slug) {
    return BASEURL + "/truyen/" + _storySlug(slug) + "/";
}

function parseListResponse(html, apiUrl) {
    try {
        var items = [], seen = {};
        var blocks = String(html).split(/<div[^>]+class="truyen-col"/);
        for (var i = 1; i < blocks.length; i++) {
            var b = blocks[i];
            var a = b.match(/class="truyen-col-title"[^>]*>\s*<a[^>]+href="[^"]*\/truyen\/([^"\/?#]+)\/?"[^>]*>([\s\S]*?)<\/a>/);
            if (!a || seen[a[1]]) continue;
            seen[a[1]] = true;
            var title = _strip(a[2]);
            var img = (b.match(/<img[^>]+src="(https?:[^"]+)"/) || [])[1] || "";
            var chap = _strip((b.match(/class="cover-chap"[^>]*>([\s\S]*?)<\/span>/) || [])[1]);
            items.push({ id: a[1], title: title, posterUrl: img || _cover(title), episode_current: chap, quality: /class="[^"]*\bfull\b/.test(b.substring(0, 800)) ? "Full" : "" });
        }
        /* trang tìm kiếm: div.sr-item */
        var sr = String(html).split(/<div class="sr-item">/);
        for (var j = 1; j < sr.length; j++) {
            var c = sr[j];
            var t = c.match(/<h3 class="sr-title">\s*<a[^>]+href="[^"]*\/truyen\/([^"\/?#]+)\/?"[^>]*>([\s\S]*?)<\/a>/);
            if (!t || seen[t[1]]) continue;
            seen[t[1]] = true;
            var tt = _strip(t[2]);
            var im = (c.match(/<img[^>]+src="(https?:[^"]+)"/) || [])[1] || "";
            var cc = (_strip(c).match(/([\d.]+)\s*chương/) || [])[1] || "";
            items.push({ id: t[1], title: tt, posterUrl: im || _cover(tt), episode_current: cc ? cc + " chương" : "", quality: /sr-full/.test(c) ? "Full" : "" });
        }
        var m = String(apiUrl || "").match(/\/page\/(\d+)/);
        var cur = m ? parseInt(m[1], 10) : 1;
        _log("truyenhh list → " + items.length);
        return _listResult(items, cur, _maxPage(html, /\/page\/(\d+)\//g));
    } catch (e) {
        _log("parseListResponse err: " + e);
        return _listResult([], 1, 1);
    }
}

/* Đọc các chương trong khối danh sách chương của 1 trang ?tc=N */
function _hhChapters(html, slug) {
    var s = String(html);
    var i = s.indexOf("danh-sach-chuong");
    if (i > 0) s = s.substring(i);
    var out = [], seen = {}, m;
    var re = new RegExp('<a[^>]+href="([^"]*/truyen/' + slug.replace(/-/g, "\\-") + '/(chuong-[^"/]+)/?)"[^>]*>([\\s\\S]*?)</a>', "g");
    while ((m = re.exec(s)) !== null) {
        if (seen[m[2]]) continue;
        var name = _strip(m[3]);
        if (!/chương/i.test(name)) continue;
        seen[m[2]] = true;
        out.push({ id: _abs(m[1]), url: _abs(m[1]), name: name, slug: m[2] });
    }
    return out;
}

function parseMovieDetail(html, apiUrl) {
    try {
        var s = String(html);
        var slug = _storySlug(apiUrl);
        var title = _strip((s.match(/<div class="truyen-detail-info">\s*<h1>([\s\S]*?)<\/h1>/) || s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]) || slug;
        var total = parseInt((s.match(/data-total="(\d+)"/) || [])[1], 10) || 0;
        var author = _strip((s.match(/Tác giả:\s*<a[^>]*>([\s\S]*?)<\/a>/) || [])[1]);
        var status = _strip((s.match(/Tình trạng:\s*<a[^>]*>([\s\S]*?)<\/a>/) || [])[1]);
        var meta = (s.match(/<div class="truyen-detail-meta">([\s\S]*?)<div class="truyen-detail-actions/) || [])[1] || "";
        var cats = [], cm, cre = /href="[^"]*\/the-loai\/[^"]+"[^>]*>([\s\S]*?)<\/a>/g;
        while ((cm = cre.exec(meta)) !== null) cats.push(_strip(cm[1]));
        var poster = _metaContent(s, "og:image") || _cover(title);
        var desc = _metaContent(s, "og:description");
        var first = _hhChapters(s, slug);
        if (!total) total = first.length;
        var pages = Math.max(1, Math.ceil(total / HH_PER));
        var meta2 = {
            mode: "server",
            totalChapters: total,
            totalPages: pages,
            pageSize: HH_PER,
            pageUrlPattern: BASEURL + "/truyen/{slug}/?tc={page}",
            chapterUrlPattern: "",
            slug: slug,
            firstPageChapters: first,
            pageDirection: "asc"
        };
        return JSON.stringify({
            id: slug, title: title, posterUrl: poster, backdropUrl: poster,
            description: desc, category: cats.join(", "), casts: author,
            status: (status ? status + " · " : "") + total + " chương",
            episode_current: total + " chương",
            chapterMeta: meta2,
            servers: [{ name: "Danh sách chương", episodes: pages > 1 ? [] : first, chapterPagination: meta2 }]
        });
    } catch (e) {
        _log("parseMovieDetail err: " + e);
        return JSON.stringify({});
    }
}

function parseChapterPageResponse(html, url) {
    try { return JSON.stringify(_hhChapters(html, _storySlug(url))); }
    catch (e) { return JSON.stringify([]); }
}

function parseDetailResponse(html) {
    var s = String(html);
    var i = s.indexOf('class="chuong-content"');
    if (i < 0) return _contentResult("");
    s = s.substring(s.indexOf(">", i) + 1);
    var e = s.indexOf('<div class="reader-nav');
    if (e > 0) s = s.substring(0, e);
    s = s.replace(/<div[^>]*class="th-qc[\s\S]*?<\/div>/gi, "").replace(/<\/?div[^>]*>/gi, "");
    return _contentResult(s);
}
