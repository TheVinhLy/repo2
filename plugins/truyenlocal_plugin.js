/* THƯ VIỆN EPUB 1 — kho listepub (native QuickJS)
   Trả metadata + epubUrl; native tự tải/parse EPUB và mở NovelReader. */
(function () {
  'use strict';

  var BASE = 'https://vaxplugins.alokillgtv05.workers.dev/tv/novel/';
  var LISTS = ['listepub.txt', 'listepub_2.txt', 'listepub_3.txt'];
  var PAGE_SIZE = 60;
  var _loaded = false;
  var _cats = [];
  var _books = [];
  var _byName = {};

  function log(m) { try { console.log('[truyenlocal] ' + m); } catch (e) {} }

  function getText(url) {
    try {
      var r = httpRequest(url, { method: 'GET', timeout: 20000 });
      return (r && r.body) ? String(r.body) : '';
    } catch (e) { return ''; }
  }

  function normBook(b, cat) {
    if (!b || !b.url) return null;
    return {
      id: String(b.id || ''),
      title: String(b.title || b.name || 'Không tên'),
      author: String(b.author || ''),
      description: String(b.description || b.desc || ''),
      cover: String(b.cover || b.poster || ''),
      format: String(b.format || 'EPUB'),
      url: String(b.url),
      category: cat || ''
    };
  }

  function loadLists() {
    if (_loaded) return;
    _loaded = true;
    var map = {};
    var order = [];
    for (var i = 0; i < LISTS.length; i++) {
      var body = getText(BASE + LISTS[i]);
      if (!body) { log('empty ' + LISTS[i]); continue; }
      var data = null;
      try { data = JSON.parse(body); } catch (e) { log('bad json ' + LISTS[i]); continue; }
      var cats = (data && data.categories) || [];
      for (var c = 0; c < cats.length; c++) {
        var cat = cats[c] || {};
        var name = String(cat.name || 'Khác');
        if (!map[name]) { map[name] = []; order.push(name); }
        var items = cat.items || [];
        for (var k = 0; k < items.length; k++) {
          var nb = normBook(items[k], name);
          if (nb) map[name].push(nb);
        }
      }
    }
    if (!order.length) { map['Tất cả'] = []; order.push('Tất cả'); }
    _cats = order.map(function (name, idx) {
      return { name: name, slug: 'c' + idx, items: map[name] };
    });
    _byName = map;
    for (var j = 0; j < _cats.length; j++) {
      for (var t = 0; t < _cats[j].items.length; t++) _books.push(_cats[j].items[t]);
    }
    log('loaded cats=' + _cats.length + ' books=' + _books.length);
  }

  function pageArg(filtersJson) {
    var page = 1;
    try {
      var f = JSON.parse(filtersJson || '{}');
      page = parseInt(f.page, 10) || 1;
    } catch (e) {}
    return page < 1 ? 1 : page;
  }

  function bookItem(b) {
    return {
      id: 'epub:' + encodeURIComponent(b.url),
      title: b.title,
      posterUrl: b.cover || '',
      backdropUrl: '',
      year: '',
      quality: b.format || 'EPUB',
      episode_current: b.format || 'EPUB',
      lang: b.author || '',
      datasend: JSON.stringify(b)
    };
  }

  function pageJson(list, page) {
    var total = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    var p = Math.min(Math.max(1, page), total);
    var start = (p - 1) * PAGE_SIZE;
    return JSON.stringify({
      items: list.slice(start, start + PAGE_SIZE).map(bookItem),
      pagination: { currentPage: p, totalPages: total }
    });
  }

  function findBook(slug, datasend) {
    if (datasend) {
      try {
        var d = JSON.parse(datasend);
        if (d && d.url) return d;
      } catch (e) {}
    }
    loadLists();
    var key = String(slug || '');
    if (key.indexOf('epub:') === 0) key = decodeURIComponent(key.substring(5));
    for (var i = 0; i < _books.length; i++) if (_books[i].url === key) return _books[i];
    return null;
  }

  window.getManifest = function () {
    return JSON.stringify({
      id: 'truyenlocal',
      name: 'THƯ VIỆN EPUB 1',
      version: '2.0',
      author: 'Alokillgtv',
      info: 'Kho EPUB online — native tải & đọc bằng trình đọc truyện chữ.',
      baseUrl: BASE,
      iconUrl: 'https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/truyenlocal.ico',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/124 Safari/537.36',
        'Referer': BASE
      },
      isEnabled: true,
      isAdult: false,
      adblock: false,
      type: 'NOVEL',
      layoutType: 'VERTICAL',
      playerType: 'exoplayer',
      subtitleCat: false
    });
  };

  window.getHomeSections = function () {
    try {
      loadLists();
      return JSON.stringify(_cats.map(function (c) {
        return { slug: c.slug, title: c.name, type: 'Grid' };
      }));
    } catch (e) { return '[]'; }
  };

  window.getPrimaryCategories = function () { return '[]'; };
  window.getFilterConfig = function () { return '{}'; };

  window.getUrlList = function (slug, filtersJson) {
    try {
      loadLists();
      var c = null;
      for (var i = 0; i < _cats.length; i++) if (_cats[i].slug === slug) c = _cats[i];
      if (!c) c = { items: _books };
      return pageJson(c.items || [], pageArg(filtersJson));
    } catch (e) {
      return JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
    }
  };

  window.getUrlSearch = function (kw, filtersJson) {
    try {
      loadLists();
      var q = String(kw || '').toLowerCase().trim();
      var list = !q ? _books : _books.filter(function (b) {
        return (b.title + ' ' + b.author).toLowerCase().indexOf(q) >= 0;
      });
      return pageJson(list, pageArg(filtersJson));
    } catch (e) {
      return JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
    }
  };

  window.getUrlDetail = function (slug, datasend) {
    var b = findBook(slug, datasend);
    if (!b) return JSON.stringify({ title: 'Không tìm thấy sách', servers: [] });
    var desc = b.description || '';
    if (b.author) desc = (desc ? desc + '\n\n' : '') + 'Tác giả: ' + b.author;
    return JSON.stringify({
      id: 'epub:' + encodeURIComponent(b.url),
      title: b.title,
      posterUrl: b.cover || '',
      backdropUrl: '',
      description: desc,
      casts: b.author || '',
      year: '',
      quality: b.format || 'EPUB',
      status: 'EPUB',
      category: b.format || 'EPUB',
      servers: [],
      epubUrl: b.url
    });
  };

  window.parseListResponse = function (html) {
    if (typeof html === 'string' && html.charAt(0) === '{') return html;
    return JSON.stringify({ items: [], pagination: { currentPage: 1, totalPages: 1 } });
  };
  window.parseSearchResponse = window.parseListResponse;
  window.parseMovieDetail = function (html) {
    if (typeof html === 'string' && html.charAt(0) === '{') return html;
    return JSON.stringify({ title: '', servers: [] });
  };
  window.parseDetailResponse = function (html) {
    return JSON.stringify({ isEmbed: false, content: html || '' });
  };
  window.parseChapterPageResponse = function (html) {
    return typeof html === 'string' ? html : JSON.stringify(html || []);
  };
})();
