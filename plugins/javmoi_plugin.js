// =============================================================================
// JAVMới Plugin
// Nguồn: https://x.javmoi.blog (chuyển hướng sang z.javmoi.blog, nội dung + video ở javchat.blog)
// Parse HTML bằng regex. Video là m3u8 lấy từ data-link của nút server.
// =============================================================================

var BASE = "https://javchat.blog";
var PAGE_SIZE = 24;

// =============================================================================
// NHÓM 1: CẤU HÌNH
// =============================================================================

function getManifest() {
    return JSON.stringify({
        "id": "javmoi",
        "name": "JAVMới",
        "version": "1.0.0",
        "baseUrl": BASE,
        "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/javmoi.ico",
        "isEnabled": true,
        "isAdult": true,
        "type": "MOVIE",
        "layoutType": "HORIZONTAL",
        "playerType": "auto"
    });
}

function getHomeSections() {
    return JSON.stringify([
        { slug: 'danh-sach/phim-moi', title: 'Phim Mới', type: 'Horizontal', path: '' },
        { slug: 'the-loai/jav-vietsub', title: 'JAV Vietsub', type: 'Horizontal', path: '' },
        { slug: 'the-loai/sex-khong-che', title: 'Không Che', type: 'Horizontal', path: '' },
        { slug: 'quoc-gia/trung-quoc', title: 'Trung Quốc', type: 'Horizontal', path: '' },
        { slug: 'quoc-gia/han-quoc', title: 'Hàn Quốc', type: 'Horizontal', path: '' },
        { slug: 'quoc-gia/viet-nam', title: 'Việt Nam', type: 'Horizontal', path: '' },
        { slug: 'quoc-gia/au-my', title: 'Âu Mỹ', type: 'Horizontal', path: '' }
    ]);
}

function getPrimaryCategories() {
    return JSON.stringify([
        { name: 'Phim Mới', slug: 'danh-sach/phim-moi' },
        { name: 'JAV', slug: 'the-loai/jav' },
        { name: 'JAV HD', slug: 'the-loai/jav-hd' },
        { name: 'JAV Vietsub', slug: 'the-loai/jav-vietsub' },
        { name: 'Vietsub', slug: 'the-loai/vietsub' },
        { name: 'Không Che', slug: 'the-loai/sex-khong-che' },
        { name: 'Sex HD', slug: 'the-loai/sexhd' },
        { name: 'Tập Thể', slug: 'the-loai/tap-the' },
        { name: 'Vụng Trộm', slug: 'the-loai/vung-trom' },
        { name: 'Gái Xinh', slug: 'the-loai/gai-xinh' },
        { name: 'Hentai', slug: 'the-loai/hentai' },
        { name: 'Clip Việt Nam', slug: 'the-loai/viet-nam-clip' },
        { name: 'XVIDEOS', slug: 'the-loai/xvideos' },
        { name: 'XNXX', slug: 'the-loai/xnxx' },
        { name: 'Nhật Bản', slug: 'quoc-gia/nhat-ban' },
        { name: 'Trung Quốc', slug: 'quoc-gia/trung-quoc' },
        { name: 'Hàn Quốc', slug: 'quoc-gia/han-quoc' },
        { name: 'Việt Nam', slug: 'quoc-gia/viet-nam' },
        { name: 'Âu Mỹ', slug: 'quoc-gia/au-my' },
        { name: 'Châu Âu', slug: 'quoc-gia/chau-au' }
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
    slug = String(slug || "danh-sach/phim-moi").split("|")[0].replace(/^\/+|\/+$/g, "");
    if (!/^(danh-sach|the-loai|quoc-gia|tu-khoa|dien-vien)\//.test(slug)) slug = "the-loai/" + slug;
    return BASE + "/" + slug + "?page=" + page;
}

function getUrlSearch(keyword, filtersJson) {
    var page = JSON.parse(filtersJson || "{}").page || 1;
    return BASE + "/?search=" + encodeURIComponent(keyword) + "&page=" + page;
}

function getUrlDetail(slug) {
    slug = String(slug || "");
    if (/^https?:\/\//i.test(slug)) return slug;
    return BASE + "/phim/" + slug;
}

function getUrlCategories() { return ""; }
function getUrlCountries() { return ""; }
function getUrlYears() { return ""; }

// =============================================================================
// NHÓM 3: PARSER
// =============================================================================

function decode(s) {
    return String(s || "")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#0?39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim();
}

function absUrl(u) {
    if (!u) return "";
    if (/^https?:\/\//i.test(u)) return u;
    if (u.indexOf("//") === 0) return "https:" + u;
    return BASE + "/" + String(u).replace(/^\/+/, "");
}

function emptyList() {
    return JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
}

function parseListResponse(html, url) {
    try {
        html = String(html || "");
        var items = [];
        var seen = {};
        // Thẻ phim ở lưới chính: <a class="m-block movie-item" href=".../phim/<slug>" title="..."> ... </a>
        var re = /<a[^>]+class="m-block movie-item"[^>]*href="[^"]*\/phim\/([^"\/?#]+)"[^>]*>([\s\S]*?)<\/a>/g;
        var m;
        while ((m = re.exec(html)) !== null) {
            var slug = m[1];
            if (seen[slug]) continue;
            seen[slug] = 1;
            var block = m[0];
            var t = block.match(/title="([^"]*)"/);
            var tt = block.match(/class="movie-title-1"[^>]*>([\s\S]*?)<\/div>/);
            var img = block.match(/<img[^>]+src="([^"]+)"/);
            var label = block.match(/class="label"[^>]*>([\s\S]*?)<\/div>/);
            items.push({
                id: slug,
                title: decode(tt ? tt[1] : (t ? t[1] : slug)),
                posterUrl: absUrl(img ? img[1] : ""),
                backdropUrl: absUrl(img ? img[1] : ""),
                description: "",
                quality: "HD",
                lang: label ? decode(label[1]) : ""
            });
        }

        var cur = 1, total = 1;
        var c = html.match(/class="currentpage pgx-b"[^>]*>\s*(\d+)/);
        if (c) cur = parseInt(c[1], 10);
        else {
            var pu = String(url || "").match(/[?&]page=(\d+)/);
            if (pu) cur = parseInt(pu[1], 10);
        }
        var pr = /[?&]page=(\d+)/g, p;
        var pag = html.indexOf("pgx-b") >= 0 ? html.substring(html.indexOf("class=\"pgx-b")) : "";
        while ((p = pr.exec(pag)) !== null) {
            var n = parseInt(p[1], 10);
            if (n > total) total = n;
        }
        if (cur > total) total = cur;

        return JSON.stringify({
            items: items,
            pagination: { currentPage: cur, totalPages: total, itemsPerPage: PAGE_SIZE }
        });
    } catch (e) {
        return emptyList();
    }
}

function parseSearchResponse(html, url) {
    return parseListResponse(html, url);
}

function parseMovieDetail(html, url) {
    try {
        html = String(html || "");
        var slugM = String(url || "").match(/\/phim\/([^\/?#]+)/);
        var slug = slugM ? slugM[1] : "";

        var t = html.match(/<h1 class="header-title">[\s\S]*?title="([^"]*)"/) ||
            html.match(/<meta property="og:title" content="([^"]*)"/);
        var title = t ? decode(t[1]).replace(/\s*-\s*Xem JAV mới tại JAVMới\s*$/, "") : slug;

        var og = html.match(/<meta property="og:image" content="([^"]+)"/);
        var thumb = html.match(/jm-player-facade[\s\S]*?<img src="([^"]+)"/);
        var poster = absUrl(thumb ? thumb[1] : (og ? og[1] : ""));

        var d = html.match(/id="film-content-wrapper"[^>]*>([\s\S]*?)<\/article>/);
        var desc = d ? decode(d[1]) : "";
        if (!desc) {
            var od = html.match(/<meta property="og:description" content="([^"]*)"/);
            desc = od ? decode(od[1]) : "";
        }

        // Nút server: <a ... class="server" data-id="..." data-link="/storage/m3u8/.../index.m3u8" data-type="m3u8">
        var episodes = [];
        var sr = /<a[^>]+class="server"[^>]*>[\s\S]*?<\/a>/g, s;
        while ((s = sr.exec(html)) !== null) {
            var link = s[0].match(/data-link="([^"]+)"/);
            if (!link) continue;
            var type = s[0].match(/data-type="([^"]*)"/);
            var name = decode(s[0].replace(/^<a[^>]*>/, ""));
            episodes.push({
                id: absUrl(link[1].replace(/&amp;/g, "&")),
                name: "Server " + (name || (episodes.length + 1)) + (type && type[1] && type[1] !== "m3u8" ? " (" + type[1] + ")" : ""),
                slug: "server-" + (episodes.length + 1)
            });
        }

        function links(label) {
            var b = html.match(new RegExp("&nbsp;" + label + ":([\\s\\S]*?)<\\/div>"));
            if (!b) return "";
            var out = [], r = /<a[^>]*>([\s\S]*?)<\/a>/g, x;
            while ((x = r.exec(b[1])) !== null) out.push(decode(x[1]));
            return out.join(", ");
        }

        return JSON.stringify({
            id: slug,
            title: title,
            posterUrl: poster,
            backdropUrl: poster,
            description: desc,
            servers: episodes.length ? [{ name: "JAVMới", episodes: episodes }] : [],
            quality: "HD",
            status: "Full",
            casts: links("Diễn viên"),
            category: links("Thể loại")
        });
    } catch (e) {
        return JSON.stringify({});
    }
}

function parseDetailResponse(html, url) {
    // episode.id đã là link .m3u8 trực tiếp
    return JSON.stringify({
        url: url || "",
        headers: { "Referer": BASE + "/", "Origin": BASE },
        subtitles: []
    });
}

function parseEmbedResponse(html, sourceUrl) {
    return JSON.stringify({ url: "", isEmbed: false });
}

function parseCategoriesResponse(html) { return "[]"; }
function parseCountriesResponse(html) { return "[]"; }
function parseYearsResponse(html) { return "[]"; }
