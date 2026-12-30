// Auto-generated offline plugin: Hoạt Hình Tải Về
var OFF_ID = "offline_anime";
var OFF_NAME = "Hoạt Hình Tải Về";
var OFF_MANIFEST_TYPE = "ANIME";
var OFF_FILTER = "ANIME";
var OFF_DESC = "Phim hoạt hình đã tải về máy.";

function log(m) { try { console.log("[offline] " + m); } catch (e) {} }

function _all() {
  try {
    var raw = (typeof vaxDownloads === 'function') ? vaxDownloads() : '[]';
    var arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) { log("vaxDownloads err: " + (e && e.message || e)); return []; }
}

function _type(t) {
  var tp = String(t.pluginType || "").toUpperCase();
  if (!tp) {
    var u = String(t.pluginUid || "");
    var i = u.lastIndexOf(':');
    if (i >= 0) tp = u.substring(i + 1).toUpperCase();
  }
  return tp || "MOVIE";
}

function _pick() {
  var arr = _all();
  if (OFF_FILTER) arr = arr.filter(function (t) { return _type(t) === OFF_FILTER; });
  return arr;
}

function _gkey(t) { return String(t.movieId || t.title || "").trim() || "unknown"; }

function _uri(p) {
  p = String(p || "");
  if (!p) return "";
  if (/^(file|content|https?):\/\//i.test(p)) return p;
  if (p.charAt(0) === '/') return 'file://' + p;
  return p;
}

function getManifest() {
  return JSON.stringify({
    "id": OFF_ID,
    "name": OFF_NAME,
    "description": OFF_DESC,
    "emptyText": "Chưa có phim nào được tải về. Hãy vào phim → TẢI PHIM.",
    "version": "1.2",
    "author": "Gom Hết",
    "info": "Danh sách phim/tập đã tải về máy. Phát offline, không cần mạng.",
    "baseUrl": "",
    "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/offline_anime.ico",
    "playerType": "exoplayer",
    "type": OFF_MANIFEST_TYPE,
    "isEnabled": true,
    "isAdult": false
  });
}

function getHomeSections() {
  return JSON.stringify([{ "slug": "downloaded", "title": OFF_NAME, "type": "Grid" }]);
}

function getUrlList(slug, filtersJson) {
  var tasks = _pick();
  var groups = {}, order = [];
  for (var i = 0; i < tasks.length; i++) {
    var t = tasks[i];
    var k = _gkey(t);
    if (!groups[k]) { groups[k] = { key: k, first: t, count: 0, total: 0, series: false }; order.push(k); }
    groups[k].count++;
    var te = parseInt(t.totalEpisodes || 0, 10) || 0;
    if (te > groups[k].total) groups[k].total = te;
    if (t.isSeries) groups[k].series = true;
  }
  var items = [];
  for (var j = 0; j < order.length; j++) {
    var g = groups[order[j]], t = g.first;
    var label;
    if (g.series) label = g.total > 0 ? ("Tải " + g.count + "/" + g.total) : (g.count + " tập");
    else label = "Full";
    items.push({
      "id": "offline:" + encodeURIComponent(g.key),
      "title": String(t.title || ""),
      "quality": String(t.quality || ""),
      "episode_current": label,
      "posterUrl": String(t.poster || ""),
      "backdropUrl": String(t.poster || ""),
      "year": String(t.year || ""),
      "lang": "Đã tải"
    });
  }
  return JSON.stringify({ "items": items, "pagination": { "currentPage": 1, "totalPages": 1 } });
}

function getUrlSearch(keyword, filtersJson) {
  return JSON.stringify({ "items": [], "pagination": { "currentPage": 1, "totalPages": 1 } });
}

function getUrlDetail(slug, datasend) {
  var key = String(slug || "").replace(/^offline:/, "");
  try { key = decodeURIComponent(key); } catch (e) {}
  var tasks = _pick().filter(function (t) { return _gkey(t) === key; });
  if (!tasks.length) return JSON.stringify({ id: "offline:" + key, title: key, servers: [] });

  var first = tasks[0];
  var byServer = {}, serverOrder = [];
  for (var i = 0; i < tasks.length; i++) {
    var t = tasks[i];
    var sn = String(t.serverName || "Đã tải");
    if (!byServer[sn]) { byServer[sn] = []; serverOrder.push(sn); }
    byServer[sn].push(t);
  }
  var servers = [];
  for (var s = 0; s < serverOrder.length; s++) {
    var name = serverOrder[s];
    var eps = byServer[name].slice().sort(function (a, b) { return (a.episodeIndex || 0) - (b.episodeIndex || 0); });
    var episodes = eps.map(function (t) {
      return {
        "id": "offline_ep:" + t.id,
        "name": String(t.episodeName || (t.isSeries ? ("Tập " + ((t.episodeIndex || 0) + 1)) : "Phim")),
        "slug": String(t.id || ""),
        "datasend": ""
      };
    });
    servers.push({ "name": name, "episodes": episodes });
  }

  return JSON.stringify({
    "id": String(slug),
    "title": String(first.title || key),
    "posterUrl": String(first.poster || ""),
    "backdropUrl": String(first.poster || ""),
    "description": String(first.description || ""),
    "year": String(first.year || ""),
    "quality": String(first.quality || ""),
    "status": "Đã tải",
    "category": String(first.genres || ""),
    "casts": String(first.author || ""),
    "servers": servers
  });
}

function getStreamLink(episodeId, datasend) {
  var id = String(episodeId || "").replace(/^offline_ep:/, "");
  var tasks = _all();
  var t = null;
  for (var i = 0; i < tasks.length; i++) { if (String(tasks[i].id) === id) { t = tasks[i]; break; } }
  if (!t || !t.filePath) return JSON.stringify({ url: "", mimeType: "video/mp4", isEmbed: false });
  var url = _uri(t.filePath);
  var path = url.split('?')[0].toLowerCase();
  var mime = String(t.mime || "");
  var ml = mime.toLowerCase();
  if (!ml || ml.indexOf('mpegurl') > -1 || ml.indexOf('octet-stream') > -1) {
    mime = "video/mp4";
    if (path.indexOf('.m3u8') > -1) mime = "application/x-mpegURL";
    else if (path.indexOf('.ts') > -1) mime = "video/mp2t";
    else if (path.indexOf('.mkv') > -1) mime = "video/x-matroska";
  }
  var audioUrl = _uri(t.audioPath || "");
  var subs = [];
  try {
    var arr = JSON.parse(t.subFiles || "[]");
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i];
      if (e && e.uri) subs.push({ url: _uri(e.uri), lang: String(e.label || "") });
    }
  } catch (e) {}
  return JSON.stringify({ url: url, mimeType: mime, audioUrl: audioUrl, subtitles: subs, isEmbed: false, headers: {} });
}