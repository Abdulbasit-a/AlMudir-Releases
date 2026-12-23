"use strict";

const OWNER = "Abdulbasit-a";
const REPO = "AlMudir-Releases";
const BRANCH = "main";
const FEED_PATH = "announcements.json";
const RAW_ROOT = "https://raw.githubusercontent.com/Abdulbasit-a/AlMudir-Releases/main/";
const API_ROOT = "https://api.github.com";
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_VIDEO = 15 * 1024 * 1024;

let token = "";
let feed = { schema: 1, updatedAt: "", items: [] };
let feedSha = "";
let editingId = "";
let selectedItem = null;

const $ = (id) => document.getElementById(id);
const authPanel = $("authPanel");
const workspace = $("workspace");
const tokenInput = $("tokenInput");
const authError = $("authError");
const feedStatus = $("feedStatus");
const itemsList = $("itemsList");
const form = $("announcementForm");

function setConnection(connected) {
  const el = $("connectionState");
  el.textContent = connected ? "متصل بمستودع الإعلانات" : "غير متصل";
  el.className = "status " + (connected ? "status-on" : "status-off");
}
function apiHeaders() {
  return { "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
}
async function api(path, options = {}) {
  const response = await fetch(API_ROOT + path, { ...options, headers: { ...apiHeaders(), ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body.message || ("GitHub API error " + response.status);
    throw new Error(message);
  }
  return body;
}
function decodeBase64Utf8(value) {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
function encodeBase64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function encodeBytes(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
function safeName(value) {
  return value.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-70) || "media";
}
function mediaTypeFor(file) {
  const name = file.name.toLowerCase();
  if (file.type === "image/gif" || name.endsWith(".gif")) return "gif";
  if (file.type === "video/mp4" || name.endsWith(".mp4")) return "video";
  if (["image/png", "image/jpeg", "image/webp"].includes(file.type) || /\.(png|jpe?g|webp)$/.test(name)) return "image";
  return "";
}
function setPreview(url, type) {
  const image = $("imagePreview"), video = $("videoPreview");
  image.hidden = true; video.hidden = true; image.removeAttribute("src"); video.pause(); video.removeAttribute("src"); video.load();
  if (!url) return;
  if (type === "video") { video.src = url; video.hidden = false; }
  else { image.src = url; image.hidden = false; }
}
async function connect() {
  authError.textContent = "";
  const candidate = tokenInput.value.trim();
  if (!candidate) { authError.textContent = "أدخل رمز الوصول أولاً."; return; }
  $("connectBtn").disabled = true;
  try {
    token = candidate;
    const repo = await api("/repos/" + OWNER + "/" + REPO);
    if (repo.full_name !== OWNER + "/" + REPO) throw new Error("المستودع غير مطابق.");
    await loadFeed();
    authPanel.hidden = true;
    workspace.hidden = false;
    setConnection(true);
  } catch (error) {
    token = "";
    authError.textContent = "تعذّر الاتصال. تحقق من الرمز وصلاحية Contents: Read and write. " + error.message;
    setConnection(false);
  } finally {
    $("connectBtn").disabled = false;
    tokenInput.value = "";
  }
}
async function loadFeed() {
  const file = await api("/repos/" + OWNER + "/" + REPO + "/contents/" + FEED_PATH + "?ref=" + BRANCH);
  feedSha = file.sha;
  feed = JSON.parse(decodeBase64Utf8(file.content));
  if (feed.schema !== 1 || !Array.isArray(feed.items)) throw new Error("بنية ملف الإعلانات غير مدعومة.");
  feedStatus.textContent = "آخر تحديث: " + (feed.updatedAt || "غير محدد") + " · " + feed.items.length + " إعلان";
  renderItems();
}
function itemMedia(item) {
  return item.mediaUrl || item.imageUrl || "";
}
function itemType(item) {
  if (item.mediaType) return item.mediaType;
  return item.imageUrl ? "image" : "";
}
function renderItems() {
  itemsList.replaceChildren();
  if (!feed.items.length) {
    const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = "لا توجد إعلانات بعد. أضف أول إعلان من النموذج.";
    itemsList.append(empty); return;
  }
  [...feed.items].sort((a,b) => (b.publishedAt || "").localeCompare(a.publishedAt || "")).forEach(item => {
    const card = document.createElement("article"); card.className = "item-card";
    const top = document.createElement("div"); top.className = "item-top";
    const titleWrap = document.createElement("div");
    const title = document.createElement("h3"); title.textContent = item.title || "(بدون عنوان)";
    const meta = document.createElement("div"); meta.className = "item-meta"; meta.textContent = (item.publishedAt || "") + " · " + (item.id || "");
    titleWrap.append(title, meta);
    const state = document.createElement("span"); state.className = "pill" + (item.isActive ? "" : " inactive"); state.textContent = item.isActive ? "نشط" : "متوقف";
    top.append(titleWrap, state); card.append(top);
    const message = document.createElement("p"); message.textContent = item.message || ""; card.append(message);
    const media = itemMedia(item), type = itemType(item);
    if (media) {
      if (type === "video") { const video = document.createElement("video"); video.src = media; video.controls = true; video.preload = "none"; video.playsInline = true; card.append(video); }
      else { const img = document.createElement("img"); img.src = media; img.alt = "وسائط الإعلان"; img.loading = "lazy"; card.append(img); }
    }
    const actions = document.createElement("div"); actions.className = "item-actions";
    const edit = document.createElement("button"); edit.className = "secondary"; edit.textContent = "تعديل"; edit.addEventListener("click", () => editItem(item.id));
    const toggle = document.createElement("button"); toggle.className = "quiet"; toggle.textContent = item.isActive ? "إيقاف الإعلان" : "إعادة النشر"; toggle.addEventListener("click", () => toggleItem(item.id));
    actions.append(edit, toggle); card.append(actions); itemsList.append(card);
  });
}
function resetForm() {
  form.reset(); editingId = ""; selectedItem = null; $("itemId").value = "";
  $("formHeading").textContent = "إعلان جديد"; $("saveBtn").textContent = "نشر الإعلان";
  $("activeInput").checked = true; $("currentMedia").hidden = true; $("removeMedia").checked = false;
  $("currentMediaName").textContent = ""; $("saveStatus").textContent = ""; setPreview("", "");
}
function editItem(id) {
  const item = feed.items.find(x => x.id === id); if (!item) return;
  editingId = id; selectedItem = item;
  $("itemId").value = id; $("titleInput").value = item.title || ""; $("messageInput").value = item.message || "";
  $("activeInput").checked = !!item.isActive; $("mediaInput").value = ""; $("removeMedia").checked = false;
  const media = itemMedia(item);
  $("currentMedia").hidden = !media; $("currentMediaName").textContent = media ? media.split("/").pop() : "";
  setPreview(media, itemType(item));
  $("formHeading").textContent = "تعديل الإعلان"; $("saveBtn").textContent = "حفظ التعديلات";
  $("announcementForm").scrollIntoView({ behavior: "smooth", block: "start" });
}
async function uploadMedia(file, id) {
  const type = mediaTypeFor(file);
  if (!type) throw new Error("صيغة الملف غير مدعومة. استخدم PNG أو JPG أو WEBP أو GIF أو MP4.");
  const limit = type === "video" ? MAX_VIDEO : MAX_IMAGE;
  if (file.size <= 0 || file.size > limit) throw new Error(type === "video" ? "حجم الفيديو يجب ألا يتجاوز 15 MB." : "حجم الصورة أو GIF يجب ألا يتجاوز 5 MB.");
  if (type === "video" && file.type && file.type !== "video/mp4") throw new Error("الفيديو المدعوم حالياً MP4 فقط.");
  const path = "announcements/" + id + "-" + crypto.randomUUID().slice(0, 8) + "-" + safeName(file.name);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const uploaded = await api("/repos/" + OWNER + "/" + REPO + "/contents/" + path.split("/").map(encodeURIComponent).join("/"), {
    method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Upload announcement media: " + path, content: encodeBytes(bytes), branch: BRANCH })
  });
  return { url: RAW_ROOT + path, type };
}
async function saveFeed() {
  feed.updatedAt = new Date().toISOString().slice(0, 10);
  const content = JSON.stringify(feed, null, 2) + "\n";
  const result = await api("/repos/" + OWNER + "/" + REPO + "/contents/" + FEED_PATH, {
    method: "PUT", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Update customer announcements", content: encodeBase64Utf8(content), sha: feedSha, branch: BRANCH })
  });
  feedSha = result.content.sha;
}
async function submitAnnouncement(event) {
  event.preventDefault();
  const title = $("titleInput").value.trim(), message = $("messageInput").value.trim();
  if (!title || !message) return;
  if (!editingId && feed.items.length >= 100) { $("saveStatus").textContent = "وصلت إلى الحد الأقصى وهو 100 إعلان."; return; }
  const saveBtn = $("saveBtn"); saveBtn.disabled = true; $("saveStatus").textContent = "جارٍ الحفظ…";
  try {
    const id = editingId || ("announcement-" + crypto.randomUUID());
    let item = editingId ? { ...feed.items.find(x => x.id === editingId) } : { id, publishedAt: new Date().toISOString().slice(0,10) };
    item.title = title; item.message = message; item.isActive = $("activeInput").checked;
    const file = $("mediaInput").files[0];
    if (file) {
      const media = await uploadMedia(file, id);
      item.mediaUrl = media.url; item.mediaType = media.type;
      item.imageUrl = media.type === "image" ? media.url : "";
    } else if ($("removeMedia").checked) {
      item.mediaUrl = ""; item.mediaType = ""; item.imageUrl = "";
    } else if (!item.mediaUrl && item.imageUrl) {
      item.mediaType = "image"; item.mediaUrl = item.imageUrl;
    }
    const index = feed.items.findIndex(x => x.id === id);
    if (index >= 0) feed.items[index] = item; else feed.items.push(item);
    await saveFeed();
    resetForm(); await loadFeed();
    $("saveStatus").textContent = "تم حفظ الإعلان.";
  } catch (error) {
    $("saveStatus").textContent = "لم يكتمل الحفظ: " + error.message + " · أعد تحميل القائمة قبل المحاولة مرة أخرى.";
  } finally { saveBtn.disabled = false; }
}
async function toggleItem(id) {
  const item = feed.items.find(x => x.id === id); if (!item) return;
  item.isActive = !item.isActive;
  try { await saveFeed(); await loadFeed(); }
  catch (error) { item.isActive = !item.isActive; alert("تعذّر تحديث الإعلان: " + error.message); }
}
function logout() {
  token = ""; feed = { schema: 1, updatedAt: "", items: [] }; feedSha = ""; editingId = ""; selectedItem = null;
  workspace.hidden = true; authPanel.hidden = false; authError.textContent = ""; setConnection(false); resetForm();
}
$("connectBtn").addEventListener("click", connect);
tokenInput.addEventListener("keydown", e => { if (e.key === "Enter") connect(); });
$("refreshBtn").addEventListener("click", async () => { try { await loadFeed(); } catch(e) { feedStatus.textContent = "فشل التحديث: " + e.message; } });
$("logoutBtn").addEventListener("click", logout);
$("resetBtn").addEventListener("click", resetForm);
$("removeMedia").addEventListener("change", e => { if (e.target.checked) setPreview("", ""); else if (selectedItem) setPreview(itemMedia(selectedItem), itemType(selectedItem)); });
$("mediaInput").addEventListener("change", () => {
  const file = $("mediaInput").files[0]; if (!file) return;
  const type = mediaTypeFor(file); if (!type) { $("saveStatus").textContent = "صيغة الملف غير مدعومة."; return; }
  const url = URL.createObjectURL(file); setPreview(url, type);
});
form.addEventListener("submit", submitAnnouncement);
window.addEventListener("beforeunload", () => { token = ""; });
setConnection(false);
