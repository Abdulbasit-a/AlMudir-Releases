const OWNER = "Abdulbasit-a";
const REPO = "AlMudir-Releases";
const BRANCH = "main";
const FEED_PATH = "announcements.json";
const RAW_ROOT = "https://raw.githubusercontent.com/Abdulbasit-a/AlMudir-Releases/main/";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const SESSION_TTL_SECONDS = 21600;

function doGet() {
  return HtmlService.createTemplateFromFile("Index").evaluate()
    .setTitle("إدارة إعلانات المُدير | همسة")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function login(password) {
  const props = PropertiesService.getScriptProperties();
  const expected = props.getProperty("ADMIN_PASSWORD");
  if (!expected || !props.getProperty("GITHUB_TOKEN")) {
    throw new Error("لم يكتمل إعداد اللوحة. أضف ADMIN_PASSWORD وGITHUB_TOKEN في Script Properties.");
  }
  const cache = CacheService.getScriptCache();
  const candidate = typeof password === "string" ? password : "";
  const attemptKey = "login-failures:" + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, candidate)
  );
  const attempts = Number(cache.get(attemptKey) || "0");
  if (attempts >= 8) throw new Error("تم إيقاف تكرار كلمة المرور هذه مؤقتاً. حاول بعد 15 دقيقة.");
  if (!candidate || candidate !== expected) {
    cache.put(attemptKey, String(attempts + 1), 900);
    throw new Error("كلمة المرور غير صحيحة.");
  }
  cache.remove(attemptKey);
  const session = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
  cache.put("admin-session:" + session, "1", SESSION_TTL_SECONDS);
  return { session: session, expiresIn: SESSION_TTL_SECONDS };
}

function logout(session) {
  if (typeof session === "string" && /^[a-f0-9]{64}$/i.test(session)) {
    CacheService.getScriptCache().remove("admin-session:" + session);
  }
  return { ok: true };
}

function assertSession_(session) {
  if (typeof session !== "string" || !/^[a-f0-9]{64}$/i.test(session)
      || CacheService.getScriptCache().get("admin-session:" + session) !== "1") {
    throw new Error("انتهت جلسة الإدارة. سجّل الدخول مرة أخرى.");
  }
}

function githubRequest_(path, method, payload) {
  const token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("لم يتم إعداد رمز GitHub في Script Properties.");
  const options = {
    method: method || "get",
    muteHttpExceptions: true,
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    }
  };
  if (payload) {
    options.contentType = "application/json";
    options.payload = JSON.stringify(payload);
  }
  const response = UrlFetchApp.fetch("https://api.github.com/repos/" + OWNER + "/" + REPO + path, options);
  const status = response.getResponseCode();
  const body = response.getContentText();
  let parsed = {};
  try { parsed = JSON.parse(body); } catch (e) {}
  if (status < 200 || status >= 300) {
    const message = parsed.message || ("GitHub API error " + status);
    throw new Error(message);
  }
  return parsed;
}

function getAnnouncements(session) {
  assertSession_(session);
  const file = githubRequest_("/contents/" + FEED_PATH + "?ref=" + BRANCH, "get");
  const bytes = Utilities.base64Decode(String(file.content || "").replace(/\s/g, ""));
  const json = Utilities.newBlob(bytes).getDataAsString("UTF-8");
  const feed = JSON.parse(json);
  if (feed.schema !== 1 || !Array.isArray(feed.items) || feed.items.length > 100) {
    throw new Error("بنية ملف الإعلانات غير مدعومة.");
  }
  return { feed: feed, sha: file.sha };
}

function saveAnnouncements(session, feed, sha) {
  assertSession_(session);
  validateFeed_(feed);
  if (typeof sha !== "string" || !/^[a-f0-9]{40}$/i.test(sha)) {
    throw new Error("بصمة ملف الإعلانات غير صالحة. حدّث القائمة ثم أعد المحاولة.");
  }
  feed.updatedAt = Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd");
  const json = JSON.stringify(feed, null, 2) + "\n";
  const content = Utilities.base64Encode(Utilities.newBlob(json, "application/json").getBytes());
  const result = githubRequest_("/contents/" + FEED_PATH, "put", {
    message: "Update customer announcements",
    content: content,
    sha: sha,
    branch: BRANCH
  });
  return { sha: result.content.sha };
}

function validateFeed_(feed) {
  if (!feed || feed.schema !== 1 || !Array.isArray(feed.items) || feed.items.length > 100) {
    throw new Error("بنية ملف الإعلانات غير صالحة أو تجاوزت الحد الأقصى.");
  }
  const ids = {};
  feed.items.forEach(function(item) {
    if (!item || typeof item.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(item.id)
        || ids[item.id] || typeof item.title !== "string" || !item.title.trim()
        || item.title.length > 120 || typeof item.message !== "string" || !item.message.trim()
        || item.message.length > 5000 || typeof item.isActive !== "boolean") {
      throw new Error("يوجد إعلان ببيانات ناقصة أو غير صالحة.");
    }
    ids[item.id] = true;
    const mediaUrl = item.mediaUrl || item.imageUrl || "";
    if (mediaUrl && !/^https:\/\/raw\.githubusercontent\.com\/Abdulbasit-a\/AlMudir-Releases\/main\/announcements\/[a-zA-Z0-9._-]+$/.test(mediaUrl)) {
      throw new Error("رابط الوسائط يجب أن يكون ملفاً مباشراً داخل مجلد announcements في مستودع الإعلانات.");
    }
    if (item.mediaType && !["image", "gif", "video"].includes(item.mediaType)) {
      throw new Error("نوع الوسائط غير مدعوم.");
    }
  });
}

function uploadAnnouncementMedia(session, fileName, base64, mimeType, announcementId) {
  assertSession_(session);
  if (typeof fileName !== "string" || typeof base64 !== "string"
      || typeof announcementId !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(announcementId)) {
    throw new Error("بيانات ملف الوسائط غير صالحة.");
  }
  const ext = (fileName.match(/\.([^.]+)$/) || [,""])[1].toLowerCase();
  const imageTypes = { png: "image", jpg: "image", jpeg: "image", webp: "image", gif: "gif" };
  const type = ext === "mp4" ? "video" : imageTypes[ext];
  if (!type) throw new Error("الصيغ المدعومة: PNG وJPG وWEBP وGIF وMP4 فقط.");
  const bytes = Utilities.base64Decode(base64);
  const limit = type === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (!bytes.length || bytes.length > limit) {
    throw new Error(type === "video" ? "حجم الفيديو يجب ألا يتجاوز 15 MB." : "حجم الصورة أو GIF يجب ألا يتجاوز 5 MB.");
  }
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-70) || ("media." + ext);
  const path = "announcements/" + announcementId + "-" + Utilities.getUuid().slice(0, 8) + "-" + safeName;
  const result = githubRequest_("/contents/" + path.split("/").map(encodeURIComponent).join("/"), "put", {
    message: "Upload announcement media: " + path,
    content: base64,
    branch: BRANCH
  });
  return { url: RAW_ROOT + path, type: type, path: path, sha: result.content.sha };
}
