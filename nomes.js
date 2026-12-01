// Lê nomes de ficheiros de capas: "ano - nome original (nome em português).jpg"
const limpar = s => s.replace(/_/g, " ").replace(/\s+/g, " ").replace(/^[\s\-–,.]+|[\s\-–,]+$/g, "").trim();
const chave = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function lerNome(ficheiro) {
  const ext = ficheiro.match(/\.(jpe?g|png|bmp|webp|gif)$/i);
  if (!ext) return null;
  let n = ficheiro.slice(0, -ext[0].length).replace(/[\s.]+$/, "");
  const r = { ficheiro, tipo: "filme", ano: "", anoFim: "", original: "", nome: "", temporada: "", parte: "", ator: "", foto: 1, duvidas: [] };
  const duvida = t => r.duvidas.push(t);
  let m = n.match(/^((?:19|20)\d\d)/);
  if (!m) duvida("sem ano no início");
  else {
    r.ano = m[1]; n = n.slice(4);
    // intervalo de anos: só conta se houver título depois do segundo ano
    const f = n.match(/^\s*-\s*((?:19|20)\d\d|20\d)(?=\s*-?\s*[^\s\d-])/);
    if (f) {
      if (f[1].length === 4 && +f[1] >= +r.ano && +f[1] < 2040) r.anoFim = f[1]; else duvida(`ano final inválido (${f[1]})`);
      r.tipo = "série"; n = n.slice(f[0].length);
    }
    n = n.replace(/^[\s\-]+/, "");
  }
  if (/ - c[óo]pia$/i.test(n)) { n = n.replace(/ - c[óo]pia$/i, ""); r.foto = 2; duvida("parece uma cópia; fica na galeria"); }
  // número de foto adicional: "(2)" ou algarismo colado ao parêntese
  if ((m = n.match(/\s*\((\d)\)$/))) { r.foto = +m[1]; n = n.slice(0, m.index); duvida(`"(${m[1]})" lido como foto adicional`); }
  else if ((m = n.match(/\)\s*(\d)$/))) { r.foto = +m[1] + (m[1] === "1" ? 1 : 0); n = n.slice(0, m.index + 1); duvida("número final lido como foto adicional"); }
  // temporada
  const eps = /(^|[\s_\-])S(\d{1,3})\s+E\d+(-\d+)?/i, curta = /(^|[\s_\-])S(\d{1,3})(-S\d{1,3})?(?![a-z0-9])/i, longa = /\b(?:season|temporada)\s*(\d{1,2})/i;
  let temp = null, resto = "";
  if ((m = n.match(longa))) { temp = m[1]; resto = n.slice(m.index + m[0].length); n = n.slice(0, m.index); }
  else if ((m = n.match(eps)) || (m = n.match(/\(prequencia/i) ? null : n.match(curta))) {
    temp = m[2]; const antes = n.slice(0, m.index), depois = n.slice(m.index + m[0].length);
    if (!limpar(antes)) n = depois;
    else { n = antes; if (/^\s*[_\-]?\s*\(/.test(depois)) n += depois; else resto = depois; }
    if (eps.test(m[0])) duvida("só alguns episódios indicados no nome");
  } else if (/\bSERIE\b/i.test(n)) {
    n = n.replace(/\bSERIE\b/i, ""); r.tipo = "série";
    if ((m = n.match(/\s(\d{1,2})$/))) { temp = m[1]; n = n.slice(0, m.index); }
  }
  if (temp !== null) {
    r.tipo = "série"; r.temporada = +temp; r.parte = limpar(resto);
    if (temp.length > 2) duvida(`temporada escrita "S${temp}", lida como ${+temp}`);
  } else if (r.tipo === "série") duvida("série sem número de temporada");
  // parênteses
  if (/\(\s*\)/.test(n)) n = n.replace(/\(\s*\)/g, "");
  const ab = (n.match(/\(/g) || []).length, fe = (n.match(/\)/g) || []).length;
  if (ab > fe) { n += ")"; duvida("faltava fechar um parêntese"); }
  if (fe > ab) { if (ab) { n = n.replace(/\)\)/, ")"); duvida("parêntese a mais"); } else duvida("falta abrir um parêntese; corrigir o nome"); }
  let pt = "";
  if ((m = n.match(/\(([^()]*)\)/))) { pt = limpar(m[1]); n = n.slice(0, m.index) + " " + n.slice(m.index + m[0].length); }
  r.original = limpar(n);
  if (/^007\b/.test(r.original) && pt) { r.ator = pt; pt = ""; }
  else if (/^Bruce Lee - /.test(pt)) { r.ator = "Bruce Lee"; pt = pt.slice(12); }
  r.nome = pt || r.original;
  if (!r.original) duvida("título vazio");
  return r;
}
// junta ficheiros do mesmo título: filmes por ano e título, séries só por título
function agrupar(nomes) {
  const fichas = new Map(), ignorados = [];
  for (const f of nomes) {
    const r = lerNome(f); if (!r) { ignorados.push(f); continue; }
    const k = r.tipo === "série" ? "s|" + chave(r.original) : `f|${r.ano}|${chave(r.original)}`;
    let x = fichas.get(k);
    if (!x) fichas.set(k, x = { tipo: r.tipo, ano: r.ano, anoFim: r.anoFim, original: r.original, nome: r.nome, ator: r.ator, fotos: [] });
    if (x.nome === x.original) x.nome = r.nome;
    x.anoFim ||= r.anoFim; x.fotos.push(r);
  }
  const lista = [...fichas.values()];
  for (const x of lista) {
    x.fotos.sort((a, b) => (a.temporada || 0) - (b.temporada || 0) || a.foto - b.foto || a.parte.localeCompare(b.parte));
    const todo = new Set();
    for (const p of x.fotos) for (const d of p.duvidas) todo.add(`${p.ficheiro}: ${d}`);
    if (x.tipo === "filme" && x.fotos.length > 1) todo.add(`Várias imagens com o mesmo título e ano (foram juntas): ${x.fotos.map(p => p.ficheiro).join(" | ")}`);
    if (x.tipo === "série") {
      const t = new Set(x.fotos.map(p => p.temporada).filter(Boolean));
      const falta = t.size ? Array.from({ length: Math.max(...t) }, (_, i) => i + 1).filter(i => !t.has(i)) : [];
      if (falta.length) todo.add(`Faltam imagens das temporadas: ${falta.join(", ")}`);
    }
    x.todo = todo;
  }
  // possíveis filmes repetidos com nomes diferentes no mesmo ano
  const F = lista.filter(x => x.tipo === "filme");
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
    const a = F[i], b = F[j]; if (a.ano !== b.ano) continue;
    const A = [chave(a.original), chave(a.nome)], B = [chave(b.original), chave(b.nome)];
    if (A.some(v => B.includes(v)) || A[0].startsWith(B[0] + " a ") || B[0].startsWith(A[0] + " a ")) {
      a.todo.add(`Possível repetido de: ${b.fotos[0].ficheiro}`); b.todo.add(`Possível repetido de: ${a.fotos[0].ficheiro}`);
    }
  }
  for (const x of lista) x.todo = [...x.todo];
  return { fichas: lista, ignorados };
}
