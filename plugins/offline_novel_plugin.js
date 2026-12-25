// Offline plugin: Truyện Chữ Tải Về
var OFF_ID = "offline_novel";
var OFF_NAME = "Truyện Chữ Tải Về";
var OFF_DESC = "Truyện chữ và truyện audio đã tải về máy.";

function log(m) { try { console.log("[offline_novel] " + m); } catch (e) {} }

function _all() {
  try {
    var raw = (typeof vaxDownloads === "function") ? vaxDownloads() : "[]";
    var arr = JSON.parse(raw || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (e) { log("vaxDownloads err: " + (e && e.message || e)); return []; }
}

function _type(t) {
  var tp = String(t.pluginType || "").toUpperCase();
  if (!tp) {
    var u = String(t.pluginUid || "");
    var i = u.lastIndexOf(":");
    if (i >= 0) tp = u.substring(i + 1).toUpperCase();
  }
  return tp || "MOVIE";
}

function _isNovelTask(t) {
  var kind = String(t.kind || "").toLowerCase();
  return _type(t) === "NOVEL" || kind === "novel" || kind === "novel_epub" ||
    kind === "novel_audio" || kind === "novel_audio_chapter";
}

function _completed(t) {
  return String(t.status || "").toUpperCase() === "COMPLETED";
}

function _chapters(tasks) {
  return tasks.filter(function (t) {
    return String(t.kind || "").toLowerCase() === "novel" && _completed(t);
  }).sort(function (a, b) { return (a.episodeIndex || 0) - (b.episodeIndex || 0); });
}

function _audioChapters(tasks) {
  return tasks.filter(function (t) {
    return String(t.kind || "").toLowerCase() === "novel_audio_chapter" && _completed(t);
  }).sort(function (a, b) { return (a.episodeIndex || 0) - (b.episodeIndex || 0); });
}

function _pick() {
  return _all().filter(_isNovelTask).filter(function (t) {
    var kind = String(t.kind || "").toLowerCase();
    return kind === "novel_epub" || kind === "novel_audio" ||
      kind === "novel_audio_chapter" || kind === "novel";
  });
}

function _key(t) {
  var kind = String(t.kind || "").toLowerCase();
  if (kind === "novel_audio" || kind === "novel_audio_chapter") {
    return String(t.datasend || t.movieId || t.title || "").replace(/^audio:/i, "").trim() || "unknown";
  }
  return String(t.movieId || t.title || "").trim() || "unknown";
}

function _file(t) {
  return String(t.filePath || "").trim();
}

function _isEpubFile(path) {
  return /\.(epub|txt)$/i.test(String(path || ""));
}

function _bookFile(tasks) {
  var epub = tasks.filter(function (t) { return String(t.kind || "").toLowerCase() === "novel_epub" && _isEpubFile(_file(t)); });
  if (epub.length) return epub[epub.length - 1].filePath;
  var audio = tasks.filter(function (t) { return String(t.kind || "").toLowerCase() === "novel_audio" && _isEpubFile(_file(t)); });
  if (audio.length) return audio[audio.length - 1].filePath;
  return "";
}

function _groups() {
  var tasks = _pick(), map = {}, order = [];
  for (var i = 0; i < tasks.length; i++) {
    var t = tasks[i], k = _key(t);
    if (!map[k]) { map[k] = []; order.push(k); }
    map[k].push(t);
  }
  var out = [];
  for (var j = 0; j < order.length; j++) {
    var k2 = order[j], list = map[k2], file = _bookFile(list);
    var hasAny = _chapters(list).length > 0 || _hasAudio(list) ||
      list.some(function (t) { return _completed(t) && String(t.kind || "").toLowerCase() === "novel_epub"; });
    if (!file && !hasAny) continue;
    out.push({ key: k2, tasks: list, file: file || "" });
  }
  return out;
}

function _countChapters(tasks) {
  return _chapters(tasks).length;
}

function _hasAudio(tasks) {
  for (var i = 0; i < tasks.length; i++) {
    var t = tasks[i];
    if (String(t.kind || "").toLowerCase() === "novel_audio" && _completed(t) && _isEpubFile(_file(t))) return true;
  }
  return false;
}

function _isAudioSlug(slug) {
  return /^audio:/i.test(String(slug || ""));
}

function _bookKey(slug) {
  return String(slug || "").replace(/^(novel|audio):/i, "");
}

function _audioTitle(title) {
  var t = String(title || "").trim();
  return /\s-\s*Audio$/i.test(t) ? t : (t + " - Audio");
}

function getManifest() {
  return JSON.stringify({
    "id": OFF_ID,
    "name": OFF_NAME,
    "description": OFF_DESC,
    "emptyText": "Chưa có truyện chữ nào được tải về. Hãy tải chương hoặc tạo audio trước.",
    "version": "2.1",
    "author": "Gom Hết",
    "info": "Truyện chữ, EPUB và audio đã tải về máy. Đọc/nghe offline, không cần mạng.",
    "baseUrl": "",
    "iconUrl": "https://raw.githubusercontent.com/TheVinhLy/repo2/main/plugins/offline_novel.ico",
    "type": "NOVEL",
    "isEnabled": true,
    "isAdult": false,
    "layoutType": "VERTICAL"
  });
}

function getHomeSections() {
  return JSON.stringify([{ "slug": "downloaded", "title": OFF_NAME, "type": "Grid" }]);
}

function getUrlList(slug, filtersJson) {
  var groups = _groups(), items = [];
  for (var i = 0; i < groups.length; i++) {
    var g = groups[i], t = g.tasks[0];
    var audio = _hasAudio(g.tasks), count = _countChapters(g.tasks);
    var audioCount = _audioChapters(g.tasks).length;
    var title = String(t.title || g.key);
    var poster = String(t.poster || "");
    var ds = { audio: false, pluginUid: String(t.pluginUid || ""), movieId: g.key };
    items.push({
      "id": "novel:" + g.key,
      "title": title,
      "posterUrl": poster,
      "backdropUrl": poster,
      "quality": "EPUB",
      "episode_current": count > 0 ? ("EPUB · " + count + " chương") : "EPUB",
      "description": String(t.description || ""),
      "year": String(t.year || ""),
      "lang": "Đã tải",
      "datasend": JSON.stringify(ds)
    });
    if (audio) {
      items.push({
        "id": "audio:" + g.key,
        "title": _audioTitle(title),
        "posterUrl": poster,
        "backdropUrl": poster,
        "quality": "AUDIO",
        "episode_current": audioCount > 0 ? ("Audio · " + audioCount + " chương") : "Audio",
        "description": String(t.description || ""),
        "year": String(t.year || ""),
        "lang": "Đã tải",
        "datasend": JSON.stringify({ audio: true, pluginUid: String(t.pluginUid || ""), movieId: g.key })
      });
    }
  }
  return JSON.stringify({ "items": items, "pagination": { "currentPage": 1, "totalPages": 1 } });
}

function getUrlSearch(keyword, filtersJson) {
  return JSON.stringify({ "items": [], "pagination": { "currentPage": 1, "totalPages": 1 } });
}

function getUrlDetail(slug, datasend) {
  var raw = String(slug || "");
  var audioItem = _isAudioSlug(raw);
  var key = _bookKey(raw);
  var groups = _groups(), g = null;
  for (var i = 0; i < groups.length; i++) {
    if (groups[i].key === key) { g = groups[i]; break; }
  }
  if (!g) return JSON.stringify({ id: raw, title: key, servers: [] });
  var first = g.tasks[0], audio = _hasAudio(g.tasks), count = _countChapters(g.tasks);
  var audioCount = _audioChapters(g.tasks).length;
  var chapterTasks = audioItem ? _audioChapters(g.tasks) : _chapters(g.tasks);
  var episodes = chapterTasks.map(function (t) {
    var idx = Number(t.episodeIndex || 0);
    return {
      id: (audioItem ? "novel:" : "novel:") + idx,
      name: String(t.episodeName || ("Chương " + (idx + 1))),
      slug: "novel-" + idx,
      datasend: String(t.datasend || ""),
      contentType: "novel"
    };
  });
  if (audioItem) {
    episodes = episodes.map(function (e, i) {
      e.id = "epub:" + (chapterTasks[i].episodeIndex || 0);
      e.slug = "epub-" + (chapterTasks[i].episodeIndex || 0);
      return e;
    });
  }
  return JSON.stringify({
    "id": raw,
    "title": audioItem ? _audioTitle(String(first.title || g.key)) : String(first.title || g.key),
    "posterUrl": String(first.poster || ""),
    "backdropUrl": String(first.poster || ""),
    "description": String(first.description || ""),
    "year": String(first.year || ""),
    "quality": audioItem ? "AUDIO" : "EPUB",
    "status": "Đã tải",
    "category": String(first.genres || ""),
    "casts": String(first.author || ""),
    "episode_current": audioItem
      ? ("Audio" + (audioCount > 0 ? " · " + audioCount + " chương" : ""))
      : ("EPUB · " + count + " chương"),
    "epubUrl": g.file,
    "servers": episodes.length ? [{
      name: (audioItem ? "Audio" : "Đã tải") + " · " + episodes.length + " chương",
      episodes: episodes,
      contentType: "novel"
    }] : []
  });
}

function getStreamLink(episodeId, datasend) {
  return JSON.stringify({ url: "", mimeType: "text/html", isEmbed: false, headers: {} });
}
