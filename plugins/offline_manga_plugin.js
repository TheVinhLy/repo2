// Auto-generated offline plugin: Phim Tải Về
var OFF_ID = "offline_manga";
var OFF_NAME = "Truyện Tranh Tải Về";
var OFF_MANIFEST_TYPE = "MANGA";
var OFF_FILTER = "MANGA";
var OFF_DESC = "Truyện tranh đã tải về máy.";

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
  return arr.filter(function (t) {
    var tp = _type(t);
    if (tp === "XMANGA") return false;
    return tp === "MANGA" || String(t.kind || "").toLowerCase() === "manga";
  });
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
    "emptyText": "Chưa có truyện nào được tải về. Hãy vào truyện → TẢI TRUYỆN.",
    "version": "1.2",
    "author": "Gom Hết",
    "info": "Danh sách truyện/chương đã tải về máy. Đọc offline, không cần mạng.",
    "baseUrl": "",
    "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/offline_manga.ico",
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
    if (g.series) label = g.total > 0 ? ("Tải " + g.count + "/" + g.total + " chương") : (g.count + " chương");
    else label = "Đã tải";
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
        "id": String(parseInt(t.episodeIndex || 0, 10) || 0),
        "name": String(t.episodeName || ("Chương " + ((parseInt(t.episodeIndex || 0, 10) || 0) + 1))),
        "slug": String(parseInt(t.episodeIndex || 0, 10) || 0),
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
  // Native MangaReader đọc trực tiếp MangaDownloadStore theo id chương;
  // plugin chỉ cung cấp danh sách/detail để UI giống Phim Tải Về.
  return JSON.stringify({ url: "", mimeType: "image/manga", isEmbed: false, headers: {} });
}
