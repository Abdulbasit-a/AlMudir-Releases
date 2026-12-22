const RELEASE_OWNER = 'Abdulbasit-a';
const RELEASE_REPO = 'AlMudir-Releases';
const RELEASE_BRANCH = 'main';
const FEED_PATH = 'announcements.json';
const IMAGE_FOLDER = 'announcements';
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('لوحة إعلانات همسة')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getAnnouncements(password) {
  authenticate_(password);
  const file = getGitHubFile_(FEED_PATH);
  if (!file) return { schema: 1, updatedAt: '', items: [] };
  const bytes = Utilities.base64Decode(String(file.content || '').replace(/\s/g, ''));
  const feed = JSON.parse(Utilities.newBlob(bytes).getDataAsString('UTF-8'));
  if (feed.schema !== 1 || !Array.isArray(feed.items)) {
    throw new Error('ملف الإعلانات الحالي غير متوافق مع البنية المتوقعة.');
  }
  return feed;
}

function saveAnnouncements(password, items) {
  authenticate_(password);
  if (!Array.isArray(items) || items.length > 100) {
    throw new Error('عدد الإعلانات غير صالح؛ الحد الأقصى 100 إعلان.');
  }

  const seenIds = {};
  const normalized = items.map(function (item) {
    const id = String(item.id || '').trim();
    if (seenIds[id]) throw new Error('معرّف إعلان مكرر.');
    seenIds[id] = true;
    const title = String(item.title || '').trim();
    const message = String(item.message || '').trim();
    const publishedAt = String(item.publishedAt || '').trim();
    const imageUrl = String(item.imageUrl || '').trim();

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new Error('معرّف إعلان غير صالح.');
    if (!title || title.length > 160) throw new Error('عنوان الإعلان مطلوب ولا يتجاوز 160 حرفاً.');
    if (!message || message.length > 5000) throw new Error('نص الإعلان مطلوب ولا يتجاوز 5000 حرف.');
    if (imageUrl && !isAllowedImageUrl_(imageUrl)) throw new Error('رابط الصورة يجب أن يكون من مجلد صور إعلانات همسة.');
    if (publishedAt && !/^\d{4}-\d{2}-\d{2}$/.test(publishedAt)) throw new Error('تاريخ النشر غير صالح.');

    return {
      id: id,
      title: title,
      message: message,
      imageUrl: imageUrl,
      publishedAt: publishedAt || Utilities.formatDate(new Date(), 'Africa/Khartoum', 'yyyy-MM-dd'),
      isActive: item.isActive !== false
    };
  });

  const feed = {
    schema: 1,
    updatedAt: Utilities.formatDate(new Date(), 'Africa/Khartoum', 'yyyy-MM-dd'),
    items: normalized
  };
  const current = getGitHubFile_(FEED_PATH);
  const payload = {
    message: 'Update Hamsa announcements feed',
    branch: RELEASE_BRANCH,
    content: Utilities.base64Encode(Utilities.newBlob(JSON.stringify(feed, null, 2), 'application/json').getBytes())
  };
  if (current && current.sha) payload.sha = current.sha;

  const saved = githubRequest_(
    'PUT',
    '/contents/' + FEED_PATH,
    payload
  );
  return { updatedAt: feed.updatedAt, count: normalized.length, commit: saved.commit && saved.commit.sha };
}

function uploadAnnouncementImage(password, fileName, base64Data) {
  authenticate_(password);
  const original = String(fileName || 'image').split(/[\\/]/).pop();
  const extMatch = original.toLowerCase().match(/\.(png|jpe?g|webp)$/);
  if (!extMatch) throw new Error('الصيغ المسموحة: PNG وJPG وJPEG وWEBP.');

  const encoded = String(base64Data || '').replace(/^data:[^,]*,/, '');
  if (!encoded || encoded.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 16) {
    throw new Error('حجم الصورة يتجاوز الحد المسموح (4 ميجابايت).');
  }
  const bytes = Utilities.base64Decode(encoded);
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw new Error('حجم الصورة غير صالح.');
  if (!isValidImageBytes_(bytes, extMatch[1])) throw new Error('محتوى الملف لا يطابق صيغة الصورة المختارة.');

  const stem = original.replace(/\.[^.]+$/, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'announcement';
  const path = IMAGE_FOLDER + '/' + stem + '_' + Date.now() + '.' + extMatch[1];
  const result = githubRequest_('PUT', '/contents/' + path, {
    message: 'Upload Hamsa announcement image',
    branch: RELEASE_BRANCH,
    content: Utilities.base64Encode(bytes)
  });
  return {
    path: path,
    imageUrl: 'https://raw.githubusercontent.com/' + RELEASE_OWNER + '/' +
      RELEASE_REPO + '/' + RELEASE_BRANCH + '/' + path,
    commit: result.commit && result.commit.sha
  };
}

function authenticate_(password) {
  const cache = CacheService.getScriptCache();
  const blockedUntil = Number(cache.get('admin_blocked_until') || 0);
  if (Date.now() < blockedUntil) throw new Error('تم إيقاف محاولات الدخول مؤقتاً. حاول بعد عشر دقائق.');

  const expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!expected || String(password || '') !== expected) {
    const failures = Number(cache.get('admin_login_failures') || 0) + 1;
    cache.put('admin_login_failures', String(failures), 600);
    if (failures >= 8) {
      cache.put('admin_blocked_until', String(Date.now() + 600000), 600);
      cache.remove('admin_login_failures');
    }
    throw new Error('كلمة المرور غير صحيحة أو لم يتم إعداد كلمة مرور الإدارة.');
  }
  cache.remove('admin_login_failures');
}

function getGitHubFile_(path) {
  const url = '/contents/' + path + '?ref=' + encodeURIComponent(RELEASE_BRANCH);
  const response = UrlFetchApp.fetch(githubUrl_(url), {
    method: 'get',
    headers: githubHeaders_(),
    muteHttpExceptions: true
  });
  const status = response.getResponseCode();
  if (status === 404) return null;
  if (status < 200 || status >= 300) {
    throw new Error('تعذّر قراءة ملف الإعلانات من GitHub (HTTP ' + status + ').');
  }
  return JSON.parse(response.getContentText());
}

function githubRequest_(method, path, body) {
  const response = UrlFetchApp.fetch(githubUrl_(path), {
    method: method.toLowerCase(),
    headers: githubHeaders_(),
    contentType: 'application/json',
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  const status = response.getResponseCode();
  const text = response.getContentText();
  if (status < 200 || status >= 300) {
    let message = 'GitHub API returned HTTP ' + status;
    try {
      const error = JSON.parse(text);
      if (error.message) message += ': ' + error.message;
    } catch (_) {}
    throw new Error(message);
  }
  return JSON.parse(text);
}

function githubUrl_(path) {
  return 'https://api.github.com/repos/' + RELEASE_OWNER + '/' + RELEASE_REPO + path;
}

function githubHeaders_() {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('لم يتم إعداد GITHUB_TOKEN في خصائص المشروع.');
  return {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
}

function isAllowedImageUrl_(value) {
  const prefix = 'https://raw.githubusercontent.com/' + RELEASE_OWNER + '/' +
    RELEASE_REPO + '/' + RELEASE_BRANCH + '/' + IMAGE_FOLDER + '/';
  return String(value || '').startsWith(prefix) &&
    /^https:\/\/raw\.githubusercontent\.com\/Abdulbasit-a\/AlMudir-Releases\/main\/announcements\/[A-Za-z0-9._-]+$/.test(String(value));
}

function isValidImageBytes_(bytes, extension) {
  const byte = index => bytes[index] & 0xff;
  if (extension === 'png') {
    return bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
      .every((value, index) => byte(index) === value);
  }
  if (extension === 'jpg' || extension === 'jpeg') {
    return bytes.length >= 3 && byte(0) === 0xff && byte(1) === 0xd8 && byte(2) === 0xff;
  }
  if (extension === 'webp') {
    const riff = String.fromCharCode(byte(0), byte(1), byte(2), byte(3));
    const webp = String.fromCharCode(byte(8), byte(9), byte(10), byte(11));
    return bytes.length >= 12 && riff === 'RIFF' && webp === 'WEBP';
  }
  return false;
}
