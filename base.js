"use strict";
/* ---------- base de dados local (IndexedDB) ---------- */
let idb;
const req = r => new Promise((y, n) => { r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
async function openDB() {
  const o = indexedDB.open("cinemateca2", 1);
  o.onupgradeneeded = () => { for (const s of ["items", "blobs", "meta"]) o.result.createObjectStore(s); };
  idb = await req(o);
  navigator.storage?.persist?.().catch(() => {});
}
const done = t => new Promise((y, n) => { t.oncomplete = y; t.onerror = t.onabort = () => n(t.error); });
const dbGet = (s, k) => req(idb.transaction(s).objectStore(s).get(k));
async function dbPut(s, k, v) { const t = idb.transaction(s, "readwrite"); t.objectStore(s).put(v, k); await done(t); }
async function dbDel(s, k) { const t = idb.transaction(s, "readwrite"); t.objectStore(s).delete(k); await done(t); }
const dbKeys = s => req(idb.transaction(s).objectStore(s).getAllKeys());
const dbAll = s => req(idb.transaction(s).objectStore(s).getAll());
const meta = {};
async function setMeta(k, v) { meta[k] = v; await dbPut("meta", k, v); }

/* ---------- pasta do computador ---------- */
let folderOk = false;
async function folderReady(ask) {
  const d = meta.dir; if (!d) return folderOk = false;
  let p = d.queryPermission ? await d.queryPermission({ mode: "readwrite" }) : "granted";
  if (p !== "granted" && ask) p = await d.requestPermission({ mode: "readwrite" });
  return folderOk = p === "granted";
}
const extOf = t => ({ "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/bmp": "bmp", "image/x-ms-bmp": "bmp" })[t] || "jpg";
async function writeFile(dir, name, data) { const w = await (await dir.getFileHandle(name, { create: true })).createWritable(); await w.write(data); await w.close(); }
async function saveOriginal(p, blob) {
  if (meta.role === "pc" && folderOk) { const o = await meta.dir.getDirectoryHandle("originais", { create: true }); await writeFile(o, `${p.id}.${p.ext}`, blob); await dbDel("blobs", p.id + "_o"); }
  else await dbPut("blobs", p.id + "_o", blob);
}
async function readOriginal(p) {
  const local = await dbGet("blobs", p.id + "_o"); if (local) return local;
  if (meta.role === "pc" && folderOk) try { const o = await meta.dir.getDirectoryHandle("originais"); return await (await o.getFileHandle(`${p.id}.${p.ext}`)).getFile(); } catch {}
  return null;
}
async function flushOriginals() {
  if (meta.role !== "pc" || !folderOk) return;
  const pend = new Set((await dbKeys("blobs")).filter(k => k.endsWith("_o")).map(k => k.slice(0, -2)));
  if (!pend.size) return;
  for (const it of items.values()) for (const p of allPhotos(it)) if (pend.has(p.id)) await saveOriginal(p, await dbGet("blobs", p.id + "_o"));
}
let backupTimer;
const snapshot = () => ({ app: "cinemateca", version: 3, config: cfg, items: [...items.values()], deleted: meta.deleted || {} });
function scheduleBackup() {
  if (meta.role !== "pc") return; clearTimeout(backupTimer);
  backupTimer = setTimeout(() => backupNow().catch(e => { console.warn(e); toast("Não foi possível gravar a cópia na pasta"); }), 800);
}
async function backupNow() { if (meta.role === "pc" && folderOk) await writeFile(meta.dir, "dados.json", JSON.stringify(snapshot())); }

/* ---------- armazenamento usado pela interface ---------- */
const store = {
  canWrite: true,
  get auto() { return !!meta.tmdb; },
  newId: () => uid() + uid().slice(-4),
  async saveConfig(c) { c.upd = Date.now(); await dbPut("meta", "config", clone(c)); scheduleBackup(); },
  async saveItem(it) { it.upd = Date.now(); await dbPut("items", it.id, clone(it)); scheduleBackup(); },
  async saveItems(l) { for (const i of l) await this.saveItem(i); },
  async deleteMany(ids) {
    const t = idb.transaction("items", "readwrite"); for (const id of ids) t.objectStore("items").delete(id); await done(t);
    const now = Date.now(); await setMeta("deleted", { ...meta.deleted, ...Object.fromEntries(ids.map(id => [id, now])) }); scheduleBackup();
  },
  async deleteItem(id) { await dbDel("items", id); await setMeta("deleted", { ...meta.deleted, [id]: Date.now() }); scheduleBackup(); }
};
const blobKeys = p => [p.id + "_v", p.id + "_t" + (p.tv || 0), p.id + "_o"];
async function dropPhotos(ps) {
  if (!ps.length) return; const ids = new Set(ps.map(p => p.id)), keys = (await dbKeys("blobs")).filter(k => ids.has(k.slice(0, k.lastIndexOf("_"))));
  const t = idb.transaction("blobs", "readwrite"); for (const k of keys) t.objectStore("blobs").delete(k); await done(t);
}
