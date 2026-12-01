"use strict";
/* ---------- Dropbox: autorização por código (PKCE) ---------- */
const b64url = b => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function dbxStart(key) {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  await setMeta("pkce", { key, verifier });
  return "https://www.dropbox.com/oauth2/authorize?" + new URLSearchParams({ client_id: key, response_type: "code", code_challenge: challenge, code_challenge_method: "S256", token_access_type: "offline" });
}
async function dbxFinish(code) {
  const { key, verifier } = meta.pkce || {}; if (!key) throw new Error("comece por abrir a página de autorização");
  const r = await fetch("https://api.dropboxapi.com/oauth2/token", { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", code: code.trim(), code_verifier: verifier, client_id: key }) });
  if (!r.ok) throw new Error("o Dropbox não aceitou o código. Peça um novo e tente outra vez.");
  const d = await r.json(); await setMeta("dbx", { key, refresh: d.refresh_token }); token = { v: d.access_token, until: Date.now() + (d.expires_in - 60) * 1000 };
}
let token = null;
async function accessToken() {
  if (token && token.until > Date.now()) return token.v;
  const r = await fetch("https://api.dropboxapi.com/oauth2/token", { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: meta.dbx.refresh, client_id: meta.dbx.key }) });
  if (!r.ok) throw new Error(r.status === 400 || r.status === 401 ? "a ligação ao Dropbox expirou. Volte a ligar nas Definições." : "o Dropbox não respondeu");
  const d = await r.json(); token = { v: d.access_token, until: Date.now() + (d.expires_in - 60) * 1000 }; return token.v;
}
const sleep = ms => new Promise(y => setTimeout(y, ms));
async function dbx(url, init) {
  for (let n = 0; ; n++) {
    let r;
    try { r = await fetch(url, { method: "POST", ...init, headers: { ...init.headers, authorization: "Bearer " + await accessToken() } }); }
    catch (e) { if (n >= 3) throw e; await sleep(1500 * (n + 1)); continue; }
    if (r.ok) return r;
    if (r.status === 401 && n < 2) { token = null; continue; }
    if ((r.status === 429 || r.status >= 500) && n < 6) { await sleep(1000 * Math.max(+r.headers.get("retry-after") || 0, n + 1)); continue; }
    const text = await r.text(), e = new Error(/insufficient_space/.test(text) ? "o espaço no Dropbox está cheio" : `Dropbox respondeu ${r.status}: ${text.slice(0, 160)}`);
    e.status = r.status; e.text = text; throw e;
  }
}
const rpc = async (path, body) => (await dbx("https://api.dropboxapi.com/2/" + path, { headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
const up = (path, blob, mode = "overwrite") => dbx("https://content.dropboxapi.com/2/files/upload", { headers: { "content-type": "application/octet-stream", "dropbox-api-arg": JSON.stringify({ path, mode, mute: true }) }, body: blob });
async function down(path) {
  const r = await dbx("https://content.dropboxapi.com/2/files/download", { headers: { "dropbox-api-arg": JSON.stringify({ path }) } });
  return { blob: await r.blob(), rev: JSON.parse(r.headers.get("dropbox-api-result") || "{}").rev };
}
async function list(path) {
  try { let d = await rpc("files/list_folder", { path, limit: 2000 }); const out = [...d.entries];
    while (d.has_more) { d = await rpc("files/list_folder/continue", { cursor: d.cursor }); out.push(...d.entries); } return out.map(e => e.name); }
  catch (e) { if (e.status === 409 && /not_found/.test(e.text)) return []; throw e; }
}
async function pool(list_, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list_.length) { const k = i++; await fn(list_[k], k); } })); }

/* ---------- sincronização ---------- */
/* depois de repor a partir da pasta, as cópias reduzidas são refeitas a partir dos originais */
async function rebuild(p, key) {
  try {
    if (key.endsWith("_v")) { const img = await loadImg(await bestSource(p)); await dbPut("blobs", key, await toBlob(scaled(img, img.naturalWidth, img.naturalHeight, 1600), .84)); }
    else await thumbBlob(p);
  } catch (e) { console.warn(e); }
  return dbGet("blobs", key);
}
const sameContent = (a, b) => !!a.del === !!b.del && JSON.stringify({ ...a, upd: 0 }) === JSON.stringify({ ...b, upd: 0 });
async function merge(remote, msg) {
  const L = new Map([...items].map(([k, v]) => [k, v])), R = new Map((remote?.items || []).map(i => [i.id, i]));
  for (const [id, upd] of Object.entries(meta.deleted || {})) L.set(id, { id, upd, del: true });
  for (const [id, upd] of Object.entries(remote?.deleted || {})) R.set(id, { id, upd, del: true });
  const base = meta.base || {}, out = new Map(), fresh = [];
  for (const id of new Set([...L.keys(), ...R.keys()])) {
    const l = L.get(id), r = R.get(id); let pick;
    if (!r) pick = l; else if (!l) pick = r; else if (l.upd === r.upd) pick = l;
    else {
      const lc = l.upd !== base[id], rc = r.upd !== base[id];
      if (lc && !rc) pick = l; else if (rc && !lc) pick = r;
      else if (sameContent(l, r)) pick = l.upd > r.upd ? l : r;
      else pick = await askConflict(l, r);
    }
    out.set(id, pick);
    if (pick === r && !pick.del && !items.has(id) && pick.todo?.length) fresh.push(pick);
  }
  /* na primeira sincronização de um telemóvel valem as definições que já estão no Dropbox */
  const first = meta.role === "phone" && !meta.lastSync;
  const config = remote?.config && (first || (remote.config.upd || 0) > (cfg.upd || 0)) ? remote.config : cfg;
  return { config, out, fresh };
}
let forceCheck = false;
async function runSync(msg) {
  msg("A ligar ao Dropbox…"); await accessToken();
  if (meta.role === "pc") await folderReady(false);
  for (let attempt = 0; ; attempt++) {
    msg("A comparar os dados…");
    let remote = null, rev = null;
    try { const d = await down("/dados.json"); rev = d.rev; remote = JSON.parse(await d.blob.text()); if (!rev) throw new Error("resposta incompleta do Dropbox"); }
    catch (e) { if (!(e.status === 409 && /not_found/.test(e.text))) throw e; }
    const { config, out, fresh } = await merge(remote, msg);
    const live = [...out.values()].filter(i => !i.del), photos = live.flatMap(allPhotos);
    /* se as fotografias são as mesmas da última sincronização completa, não se volta a verificar uma a uma */
    const sig = meta.role + "|" + (meta.gallery || "all") + "|" + photos.map(p => p.id + ":" + (p.tv || 0)).sort().join(",");
    const skip = meta.photoSig === sig && !forceCheck;
    /* 1. enviar fotografias em falta */
    const there = skip ? new Set() : new Set(await list("/fotos")), jobs = [];
    if (!skip) for (const p of photos) for (const [key, name] of [[p.id + "_v", p.id + "_v.jpg"], [p.id + "_t" + (p.tv || 0), `${p.id}_t${p.tv || 0}.jpg`]]) if (!there.has(name)) jobs.push({ p, key, name });
    let n = 0;
    await pool(jobs, 3, async j => { let b = await dbGet("blobs", j.key); if (!b && meta.role === "pc") b = await rebuild(j.p, j.key); if (b) await up("/fotos/" + j.name, b); msg(`A enviar fotografias: ${++n} de ${jobs.length}`); });
    /* 2. originais das fotografias novas: do telemóvel para o computador */
    const incoming = new Set(await list("/entrada"));
    if (meta.role === "phone") {
      const pend = new Set((await dbKeys("blobs")).filter(k => k.endsWith("_o")));
      for (const p of photos) if (pend.has(p.id + "_o")) { msg("A enviar originais…"); if (!incoming.has(`${p.id}.${p.ext}`)) await up(`/entrada/${p.id}.${p.ext}`, await dbGet("blobs", p.id + "_o")); await dbDel("blobs", p.id + "_o"); }
    } else if (folderOk) {
      for (const p of photos) if (incoming.has(`${p.id}.${p.ext}`)) { msg("A receber originais do telemóvel…"); await saveOriginal(p, (await down(`/entrada/${p.id}.${p.ext}`)).blob); await rpc("files/delete_v2", { path: `/entrada/${p.id}.${p.ext}` }); }
    }
    /* 3. enviar os dados */
    const deleted = Object.fromEntries([...out.values()].filter(i => i.del).map(i => [i.id, i.upd]));
    const data = { app: "cinemateca", version: 3, config, items: live, deleted };
    const changed = !remote || JSON.stringify(data) !== JSON.stringify(remote);
    if (changed) try { msg("A enviar os dados…"); await up("/dados.json", new Blob([JSON.stringify(data)]), rev ? { ".tag": "update", update: rev } : "add"); }
      catch (e) { if (e.status === 409 && /conflict/.test(e.text) && attempt < 3) continue; throw e; }
    /* 4. gravar neste aparelho */
    msg("A guardar neste aparelho…");
    for (const i of out.values()) { if (i.del) { if (items.has(i.id)) { await dropPhotos(allPhotos(items.get(i.id))); await dbDel("items", i.id); } } else if (items.get(i.id) !== i) await dbPut("items", i.id, i); }
    items = new Map(live.map(i => [i.id, i])); cfg = config;
    await dbPut("meta", "config", cfg); await setMeta("deleted", deleted);
    await setMeta("base", Object.fromEntries([...out.values()].map(i => [i.id, i.upd])));
    /* 5. receber fotografias */
    const have = new Set(await dbKeys("blobs")), want = [];
    if (!skip) for (const it of live) allPhotos(it).forEach((p, i) => {
      const t = p.id + "_t" + (p.tv || 0); if (!have.has(t)) want.push({ key: t, name: `${p.id}_t${p.tv || 0}.jpg` });
      if (!have.has(p.id + "_v") && (meta.gallery !== "covers" || i === 0)) want.push({ key: p.id + "_v", name: p.id + "_v.jpg" });
    });
    n = 0; let missing = 0;
    await pool(want, 4, async w => { try { await dbPut("blobs", w.key, (await down("/fotos/" + w.name)).blob); } catch (e) { if (e.status !== 409) throw e; missing++; } msg(`A receber fotografias: ${++n} de ${want.length}`); });
    /* 6. limpar no Dropbox fotografias que já não são usadas */
    const used = new Set(photos.flatMap(p => [p.id + "_v.jpg", `${p.id}_t${p.tv || 0}.jpg`]));
    if (!skip) for (const name of there) if (!used.has(name)) try { await rpc("files/delete_v2", { path: "/fotos/" + name }); } catch (e) { console.warn(e); }
    if (!skip) await setMeta("photoSig", sig);
    await setMeta("lastSync", Date.now()); await flushOriginals(); await backupNow().catch(console.warn);
    return { fresh, missing };
  }
}
