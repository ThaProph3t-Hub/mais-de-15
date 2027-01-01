"use strict";
const $ = (s, r = document) => r.querySelector(s), main = $("#main");
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = (x, c = 2) => x.toFixed(c).replace(".", ",");
const pct = (x, c = 0) => num(x * 100, c) + "%";
const POR_DIA = 5;
const ler = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
let D, H = {}, T = null, ecra = "jogos", dia = null;
let apostas = ler("apostas", {}), regra = null, modo = ler("modo", "tres");
const MODOS = { tres: "As 4 regras", anterior: "Regra anterior", duas: "As duas juntas" };
if (!MODOS[modo]) modo = "tres";
let linha = ler("linha", "25") === "15" ? "15" : "25";
const LINHA = { 25: "2,5", 15: "1,5" };
const certa = (r, l) => r[0] + r[1] > (l === "25" ? 2 : 1);
const P = j => j["p" + linha], chave = id => linha === "25" ? id + "|25" : id, linhaDe = k => k.split("|")[4] || "15";
// Ao vivo com 0–0: parte dos golos que costuma já ter acontecido a cada minuto (2.562 golos medidos)
const MOMENTOS = { 0: 0, 10: .08, 15: .12, 20: .16 };
const mais = (l, k) => 1 - Math.exp(-l) * (k === "25" ? 1 + l + l * l / 2 : 1 + l);
function pAos(j, min) {
  if (!+min) return P(j);
  let a = .01, b = 12;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (mais(m, linha) < P(j)) a = m; else b = m; }
  return mais((a + b) / 2 * (1 - MOMENTOS[min]), linha);
}
const conta = h => [...h].filter(x => x === "1").length, soma = u => u.reduce((a, b) => a + b, 0);
const hojeISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const HOJE = new URLSearchParams(location.search).get("hoje") || hojeISO();
const nomeDia = (d, curto) => {
  const n = Math.round((new Date(d) - new Date(HOJE)) / 864e5);
  if (n === 0) return "Hoje"; if (n === 1) return "Amanhã";
  return new Date(d + "T12:00").toLocaleDateString("pt-PT", curto ? { day: "numeric", month: "short" } : { weekday: "short", day: "numeric", month: "short" });
};
const minimo = p => Math.ceil(100 / p - 1e-9) / 100;
// Uma linha por condição: [texto, liga, casa, fora] ou [texto, confronto]. Cada célula é [valor, cumpre].
const linhas = j => {
  const h = j.h2h, c = conta(h), l = [], n = i => modo === "tres" ? i + ". " : "";
  if (modo !== "anterior") l.push(
    [n(1) + "Golos marcados por jogo", null, [num(j.H.gm, 1), j.H.gm >= regra.gm], [num(j.A.gm, 1), j.A.gm >= regra.gm]],
    [n(2) + "Entre si, com 2+ golos", [h ? `${c} em ${h.length}` : "sem jogos", h.length >= D.minH2H && c / h.length >= regra.h2h]],
    [n(3) + "Últimos 5, com 2+ golos", null, [soma(j.H.ult) + " em 5", soma(j.H.ult) >= regra.l5], [soma(j.A.ult) + " em 5", soma(j.A.ult) >= regra.l5]]);
  if (modo !== "tres") l.push(
    ["Jogos com 2+ golos", [pct(j.liga.p15), j.liga.p15 >= regra.p15], [pct(j.H.p15), j.H.p15 >= regra.p15], [pct(j.A.p15), j.A.p15 >= regra.p15]],
    ["Golos por jogo", null, [num(j.H.media, 1), j.H.media > regra.media], [num(j.A.media, 1), j.A.media > regra.media]],
    ["Marca na 1.ª parte", null, [pct(j.H.parte1), j.H.parte1 >= regra.parte1], [pct(j.A.parte1), j.A.parte1 >= regra.parte1]]);
  return l;
};
const falhas = j => linhas(j).filter(l => l.slice(1).some(c => c && !c[1])).length;
const lerOdd = s => { const x = parseFloat(String(s).replace(",", ".")); return x > 1 && x < 100 ? x : null; };

const cruz = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4C8 8 12 12 17 17M16 3C12 8 8 12 4 17"/></svg>';
const cel = (c, n = 1) => c ? `<td colspan="${n}" class="${c[1] ? "sim" : "nao"}">${c[1] ? cruz : ""}${c[0]}<span class="so-leitor">${c[1] ? " cumpre" : " não cumpre"}</span></td>` : '<td class="nada"></td>';
function talao(j) {
  const lg = modo !== "tres", a = apostas[chave(j.id)], mm = a ? a.min || 0 : 0;
  return `<article class="jogo" data-id="${esc(j.id)}"><div class="corpo">
  <div class="quando">${j.t ? esc(j.t) + ", " : ""}${esc(D.ligas[j.div])}</div>
  <h3>${esc(j.h)} – ${esc(j.a)}</h3>
  <table class="grelha"><colgroup><col>${lg ? "<col>" : ""}<col><col></colgroup>
  <thead><tr><td class="nada"></td>${lg ? '<th scope="col">Liga</th>' : ""}<th scope="col">Casa</th><th scope="col">Fora</th></tr></thead><tbody>
  ${linhas(j).map(([t, ...c]) => `<tr><th scope="row">${t}</th>${c.length === 1 ? (lg ? cel(null) : "") + cel(c[0], 2) : (lg ? cel(c[0]) : "") + cel(c[1]) + cel(c[2])}</tr>`).join("")}
  </tbody></table></div>
  <div class="canhoto"><label>Momento da aposta<select class="momento" ${a ? "disabled" : ""}>${Object.keys(MOMENTOS).map(t => `<option value="${t}" ${+t === mm ? "selected" : ""}>${+t ? `0–0 aos ${t} min` : "Antes do jogo"}</option>`).join("")}</select></label>
  <div class="min">${modo === "tres" ? "4. Odd mínima" : "Odd mínima"}<b></b><span></span></div>
  <label>Odd da sua casa<input class="odd" inputmode="decimal" autocomplete="off" value="${a ? num(a.odd) : ""}" ${a ? "readonly" : ""}></label>
  <div class="vered" role="status"></div>
  <button class="guardar${a ? " sai" : ""}" ${a ? "" : "hidden"}>${a ? "Retirar do registo" : "Registar aposta"}</button></div></article>`;
}
const lerAposta = art => ({ odd: lerOdd($(".odd", art).value), min: +$(".momento", art).value });
function vered(art) {
  const j = D.jogos.find(x => x.id === art.dataset.id), { odd: o, min } = lerAposta(art), v = $(".vered", art), b = $(".guardar", art);
  const p = pAos(j, min), m = minimo(p);
  $(".min b", art).textContent = num(m); $(".min span", art).textContent = pct(p) + " de probabilidade";
  v.className = "vered"; v.textContent = ""; b.hidden = !apostas[chave(j.id)] && !o;
  if (!o) return;
  const bom = o >= m, e = (p - 1 / o) * 100;
  v.classList.add(bom ? "bom" : "mau");
  v.textContent = `${bom ? "Tem vantagem" : "Sem vantagem, não aposte"}. A odd exige ${pct(1 / o, 1)} e estimamos ${pct(p, 1)} (${e < 0 ? "−" : "+"}${num(Math.abs(e), 1)} pontos).`;
}
const escolha = () => `<div class="modos" role="group" aria-label="Regra">${Object.entries(MODOS).map(([k, t]) => `<button data-modo="${k}" aria-pressed="${k === modo}">${t}</button>`).join("")}</div>`;
function jogos() {
  const dias = [...new Set([HOJE, ...D.jogos.map(j => j.d)])].filter(d => d >= HOJE).sort();
  if (!dias.includes(dia)) dia = HOJE;
  const doDia = D.jogos.filter(j => j.d === dia).sort((a, b) => P(b) - P(a));
  const bons = doDia.filter(j => !falhas(j)), quase = doDia.filter(j => falhas(j) === 1).slice(0, 5);
  const idade = (Date.now() - new Date(D.atualizado)) / 36e5;
  let h = "";
  if (idade > 40 && !location.search) h += `<p class="aviso">Os dados são de ${new Date(D.atualizado).toLocaleDateString("pt-PT")}. A atualização diária pode ter parado: veja o separador Actions no GitHub.</p>`;
  h += escolha() + `<div class="dias">${dias.map(d => `<button data-dia="${d}" aria-pressed="${d === dia}">${nomeDia(d)}</button>`).join("")}</div>`;
  if (!doDia.length) h += `<p class="vazio">${dia === HOJE ? "Hoje não há" : "Não há"} jogos para analisar nestas ligas.${D.semDados ? " No início da época, cada equipa precisa de " + D.minJogos + " jogos antes de entrar na análise." : ""}</p>`;
  else if (!bons.length) h += `<p class="vazio">Nenhum dos ${doDia.length} jogos deste dia cumpre ${modo === "tres" ? "as 3 primeiras regras" : modo === "duas" ? "as duas regras juntas" : "a regra anterior"}. Não apostar também é uma decisão.</p>`;
  else h += `<p>${bons.length === 1 ? "1 jogo cumpre" : bons.length + " jogos cumprem"} ${modo === "tres" ? "as 3 primeiras regras" : "todas as condições"}, em ${doDia.length} analisados.${modo === "tres" ? " Escreva a odd da sua casa para verificar a 4.ª." : ""}${bons.length > POR_DIA ? ` Estes são os ${POR_DIA} mais prováveis.` : ""}</p>` + bons.slice(0, POR_DIA).map(talao).join("");
  if (quase.length) h += `<details class="quase"><summary>Jogos que falham só uma condição (${quase.length})</summary>${quase.map(talao).join("")}</details>`;
  h += `<details class="regra"><summary>Ajustar os limites</summary>
  ${modo !== "anterior" ? ctl("gm", "Golos marcados por jogo por cada equipa, pelo menos", .8, 2, .1, fmt.gm) + ctl("h2h", "Jogos entre si com 2+ golos, pelo menos", .5, 1, .05, pct) + ctl("l5", "Dos últimos 5 jogos de cada equipa, com 2+ golos pelo menos", 2, 5, 1, String) : ""}
  ${modo !== "tres" ? ctl("p15", "Jogos com 2+ golos (liga e equipas), pelo menos", .6, .95, .05, pct) + ctl("media", "Golos por jogo de cada equipa, mais de", 2, 4, .1, fmt.media) + ctl("parte1", "Equipa marca na 1.ª parte, pelo menos", .3, .8, .05, pct) : ""}
  <p>O registo das sugestões e o teste usam sempre os valores originais.</p><button class="simples" data-repor>Repor os valores originais</button></details>`;
  main.innerHTML = h; main.querySelectorAll(".jogo").forEach(vered);
}
const fmt = { gm: x => num(x, 1), h2h: pct, l5: String, p15: pct, parte1: pct, media: x => num(x, 1) };
const ctl = (k, t, a, b, s, f) => `<label>${t}<output id="o-${k}">${f(regra[k])}</output><input type="range" data-regra="${k}" min="${a}" max="${b}" step="${s}" value="${regra[k]}"></label>`;

function resolver() {
  let mudou = false;
  for (const [id, a] of Object.entries(apostas)) if (!a.res) {
    const [div, d, h, f] = id.split("|");
    const k = Object.keys(D.resultados).find(k => { const x = k.split("|"); return x[0] === div && x[2] === h && x[3] === f && Math.abs(new Date(x[1]) - new Date(d)) <= 1728e5; });
    if (k) { a.res = D.resultados[k]; mudou = true; }
  }
  if (mudou) gravar("apostas", apostas);
}
const res = (r, l) => !r ? "Por jogar" : r === "adiado" ? "Adiado" : `<span class="${certa(r, l) ? "certo" : "falha"}">${r[0]}–${r[1]}</span>`;
const sinal = x => (x > 0 ? "+" : x < 0 ? "−" : "") + num(Math.abs(x));
function registo() {
  const m = Object.entries(apostas).sort((a, b) => a[0].split("|")[1] < b[0].split("|")[1] ? 1 : -1), f = m.filter(x => x[1].res);
  let h = "<h2>As suas apostas de futebol</h2>";
  if (!m.length) h += "<p>Ainda não registou nenhuma. No ecrã Futebol, escreva a odd da sua casa e carregue em Registar aposta. Funciona também para testar sem dinheiro.</p>";
  else {
    if (f.length) { const c = f.filter(([k, a]) => certa(a.res, linhaDe(k))), s = c.reduce((t, x) => t + x[1].odd, 0) - f.length;
      h += `<p>${c.length} ${c.length === 1 ? "certa" : "certas"} em ${f.length}. Saldo de <b>${sinal(s)}</b> ${Math.abs(s) === 1 ? "unidade" : "unidades"}, apostando 1 unidade em cada jogo.</p>`; }
    h += `<div class="rolo"><table class="lista"><thead><tr><th scope="col">Jogo</th><th scope="col">Dia</th><th scope="col">Odd</th><th scope="col">Resultado</th></tr></thead><tbody>${m.map(([id, a]) => { const x = id.split("|"), l = linhaDe(id); return `<tr><th scope="row">${esc(x[2])} – ${esc(x[3])}<small>Mais de ${LINHA[l]}${a.casa ? ", " + esc(a.casa) : ""}${a.min ? `, 0–0 aos ${a.min} min` : ""}</small></th><td>${nomeDia(x[1], 1)}</td><td>${num(a.odd)}</td><td>${res(a.res, l)}</td></tr>`; }).join("")}</tbody></table></div>`;
  }
  h += "<p>As de ténis estão no ecrã Ténis. Este registo fica só neste aparelho: o telemóvel e o computador têm registos separados.</p>";
  const dias = Object.keys(H).sort().reverse(), t = dias.flatMap(d => H[d].filter(x => x.r.includes(modo))), g = t.filter(x => Array.isArray(x.res));
  h += `<h2>Sugestões para mais de ${LINHA[linha]}</h2>` + escolha();
  if (!t.length) h += "<p>As sugestões de cada dia ficam aqui gravadas antes dos jogos, para ver o acerto real.</p>";
  else {
    const c = g.filter(x => certa(x.res, linha)).length;
    if (g.length) h += `<p>${c} ${c === 1 ? "certa" : "certas"} em ${g.length} (${pct(c / g.length)}). A aplicação esperava ${pct(g.reduce((s, x) => s + P(x), 0) / g.length)}.</p>`;
    h += `<div class="rolo"><table class="lista"><thead><tr><th scope="col">Jogo</th><th scope="col">Dia</th><th scope="col">Odd mín.</th><th scope="col">Resultado</th></tr></thead><tbody>${dias.slice(0, 60).flatMap(d => H[d].filter(x => x.r.includes(modo)).map(x => `<tr><th scope="row">${esc(x.h)} – ${esc(x.a)}</th><td>${nomeDia(d, 1)}</td><td>${num(minimo(P(x)))}</td><td>${res(x.res, linha)}</td></tr>`)).join("")}</tbody></table></div>`;
  }
  main.innerHTML = h;
}
function teste() {
  const X = T && T[linha];
  if (!X) { main.innerHTML = '<p class="vazio">O teste histórico aparece depois da primeira atualização completa.</p>'; return; }
  const taxa = x => x ? pct(x.certos / x.n, 1) : "–", N = x => x ? x.n.toLocaleString("pt-PT") : "0";
  const tab = (cab, corpo) => `<div class="rolo"><table class="lista"><thead><tr>${cab.map(c => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${corpo.map(([a, ...b]) => `<tr><th scope="row">${esc(a)}</th>${b.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const ret = x => x && x.nMercado ? `<span class="${x.retorno >= 0 ? "certo" : "falha"}">${sinal(x.retorno * 100).replace(/,(\d)\d$/, ",$1")}%</span>` : "–";
  let h = `<h2>Mais de ${LINHA[linha]} em épocas passadas</h2>` + tab(["Regra", "Escolhas", "Certas", "Ganho"], [["Sem filtro", N(X.todos.total), taxa(X.todos.total), ret(X.todos.total)], ...Object.entries(MODOS).map(([k, t]) => [t, N(X[k].total), taxa(X[k].total), ret(X[k].total)])]);
  h += `<p>Ganho é o resultado de apostar o mesmo valor em cada jogo, em percentagem do total apostado. ${linha === "25" ? "Usa a média real das odds das casas." : "É uma estimativa feita a partir das odds de mais de 2,5 golos."} A 4.ª regra não entra no teste, porque depende da odd que escrever.</p>` + escolha();
  const r = X[modo].total;
  if (!r) h += "<p>Esta regra não escolheu nenhum jogo nas épocas testadas.</p>";
  else {
    if (r.nMercado) {
      const v = r.certosMercado - r.mercado, e = 1.96 * Math.sqrt(r.certosMercado * (1 - r.certosMercado) / r.nMercado);
      h += `<p>Nos jogos escolhidos, as odds das casas previam ${pct(r.mercado, 1)} de acerto e houve ${pct(r.certosMercado, 1)}. ${v > e ? "A regra acertou mais do que elas previam." : v < -e ? "A regra acertou menos do que elas previam." : "A diferença cabe no acaso: a regra não mostra vantagem sobre as casas."}</p>`;
    }
    const g = (c, nome) => Object.entries(X[modo][c]).map(([k, x]) => [nome(k), N(x), taxa(x), taxa(X.todos[c][k])]);
    h += "<h2>Por época</h2>" + tab(["Época", "Escolhas", "Certas", "Sem filtro"], g("epocas", k => k));
    h += "<h2>Por liga</h2>" + tab(["Liga", "Escolhas", "Certas", "Sem filtro"], g("ligas", k => D.ligas[k] || k));
  }
  main.innerHTML = h;
}
/* Ténis: o Nuno escreve os dados que vê; a regra escolhe favorito ou underdog pela forma recente.
   Números medidos em 37.991 jogos ATP e WTA (2010 a 2021), com margem da casa de 7,5%. */
const VAZIO = () => ({ n: ["", ""], o: ["", ""], f: [["", "", "", "", ""], ["", "", "", "", ""]] });
let tn = ler("tenisRascunho", null) || VAZIO(), tenisAp = ler("tenis", []);
const HIST = { fav: "75% certas e perda média de 5%", und: "38% certas e perda média de 11%" };
function analisarTenis() {
  const o = tn.o.map(lerOdd), v = tn.f.map(f => f.filter(x => x === "V").length), cheio = tn.f.every(f => f.every(Boolean));
  if (!o[0] || !o[1]) return { falta: "Escreva as duas odds." };
  const inv = 1 / o[0] + 1 / o[1];
  if (inv < 1 || inv > 1.3) return { falta: "Confirme as odds: estas duas não podem ser do mesmo jogo e da mesma casa." };
  if (o[0] === o[1]) return { falta: "As odds são iguais: não há favorito nem underdog." };
  const fav = o[0] < o[1] ? 0 : 1, l = Math.log(o[1 - fav] / o[fav]), pf = 1 / (1 + Math.exp(-1.12 * l));
  const p = fav ? [1 - pf, pf] : [pf, 1 - pf], dif = v[fav] - v[1 - fav];
  return { o, v, fav, p, margem: inv - 1, cheio, esc: !cheio ? null : dif >= 2 ? "fav" : dif <= -2 ? "und" : "nao" };
}
const nomeT = i => tn.n[i].trim() || "Jogador " + (i + 1);
function verTenis() {
  const a = analisarTenis(), s = $("#sug"), d = $("#det"), b = $("#regT");
  d.className = ""; b.innerHTML = "";
  [0, 1].forEach(i => { $("#papel" + i).textContent = a.falta ? "" : i === a.fav ? "Favorito" : "Underdog"; });
  if (a.falta) { s.textContent = "–"; d.textContent = a.falta; return; }
  const i = a.esc === "fav" ? a.fav : 1 - a.fav, g = k => a.p[k] * a.o[k] - 1, pc = x => sinal(x * 100).replace(/\d$/, "") + "%";
  const contas = `Margem da casa: ${pct(a.margem, 1)}. Ganho esperado: ${[0, 1].map(k => `${esc(nomeT(k))} ${pc(g(k))}`).join(", ")}.`;
  if (!a.cheio) { s.textContent = "–"; d.innerHTML = "Marque os últimos 5 resultados de cada jogador.<br>" + contas; }
  else if (a.esc === "nao") { s.textContent = "Não apostar"; d.innerHTML = `A forma é parecida (${a.v[0]} e ${a.v[1]} vitórias).<br>` + contas; }
  else { s.textContent = nomeT(i); d.innerHTML = `${a.esc === "fav" ? "Favorito" : "Underdog"}, com ${a.v[i]} vitórias contra ${a.v[1 - i]}. No passado, esta escolha teve ${HIST[a.esc]}.<br>${contas}`; }
  b.innerHTML = [0, 1].map(k => `<button class="guardar${a.esc === "fav" || a.esc === "und" ? (k === i ? "" : " sai") : " sai"}" data-regt="${k}">Registar ${esc(nomeT(k))}</button>`).join("");
}
function tenis() {
  const jog = i => `<fieldset class="jogador"><legend>Jogador ${i + 1} <span id="papel${i}"></span></legend>
  <label>Nome<input data-t="n" data-i="${i}" autocomplete="off" value="${esc(tn.n[i])}"></label>
  <label>Odd<input data-t="o" data-i="${i}" inputmode="decimal" autocomplete="off" value="${esc(tn.o[i])}"></label>
  <div class="forma"><span>Últimos 5</span>${tn.f[i].map((x, k) => bola(i, k, x)).join("")}</div></fieldset>`;
  const f = tenisAp.filter(a => a.res), c = f.filter(a => a.res === "V"), s = c.reduce((t, a) => t + a.odd, 0) - f.length;
  let h = `<p>Abra o jogo no <a href="https://www.flashscore.pt/tenis/" target="_blank" rel="noopener">Flashscore</a>, copie as odds de uma casa e, no separador H2H, veja os últimos 5 resultados de cada um. Toque nas casas: V é vitória, D é derrota.</p>
  <article class="jogo"><div class="corpo">${jog(0)}${jog(1)}<button class="simples" id="limparT">Limpar</button></div>
  <div class="canhoto"><div>Sugestão<b id="sug" class="sug"></b></div><div id="det" role="status"></div><div id="regT"></div></div></article>
  <details><summary>Como escolhe</summary><p>Aposta no favorito se ele tiver pelo menos mais 2 vitórias do que o outro nos últimos 5 jogos. Aposta no underdog se for ele a ter mais 2. Com menos diferença, não aposta.</p>
  <p>Testada em 37.991 jogos, esta regra perde dinheiro: 5% do apostado no favorito e 11% no underdog, com uma margem da casa de 7,5%. A forma recente já está incluída na odd. Use-a para prever, não para ganhar.</p></details>
  <h2>As suas apostas de ténis</h2>`;
  if (!tenisAp.length) h += "<p>Ainda não registou nenhuma. Depois do jogo, marque aqui se ganhou ou perdeu.</p>";
  else {
    if (f.length) h += `<p>${c.length} ${c.length === 1 ? "certa" : "certas"} em ${f.length}. Saldo de <b>${sinal(s)}</b> ${Math.abs(s) === 1 ? "unidade" : "unidades"}, apostando 1 unidade em cada jogo.</p>`;
    h += `<div class="rolo">${tenisAp.map((a, i) => `<div class="apt"><div><b>${esc(a.pick)}</b> a ${num(a.odd)}, contra ${esc(a.outro)}<small>${nomeDia(a.d, 1)}, ${a.tipo === "fav" ? "favorito" : "underdog"}${a.seguiu ? ", sugerido" : ""}</small></div><div class="acoes"><button data-rest="V" data-i="${i}" aria-pressed="${a.res === "V"}">Ganhou</button><button data-rest="D" data-i="${i}" aria-pressed="${a.res === "D"}">Perdeu</button><button data-rest="X" data-i="${i}">Retirar</button></div></div>`).join("")}</div>`;
  }
  main.innerHTML = h; verTenis();
}
const bola = (i, k, x) => `<button class="res ${x === "V" ? "v" : x === "D" ? "d" : ""}" data-bola="${i}${k}" aria-label="Jogo ${k + 1}: ${x === "V" ? "vitória" : x === "D" ? "derrota" : "por marcar"}">${x || "&nbsp;"}</button>`;
function cliqueTenis(b) {
  if (b.dataset.bola) {
    const [i, k] = b.dataset.bola, x = tn.f[i][k];
    tn.f[i][k] = x === "" ? "V" : x === "V" ? "D" : "";
    b.outerHTML = bola(+i, +k, tn.f[i][k]); $(`[data-bola="${i}${k}"]`).focus(); verTenis();
  } else if (b.id === "limparT") { tn = VAZIO(); tenis(); $("[data-t=n]").focus(); }
  else if (b.dataset.regt) {
    const k = +b.dataset.regt, a = analisarTenis(), tipo = k === a.fav ? "fav" : "und";
    tenisAp.unshift({ d: HOJE, pick: nomeT(k), outro: nomeT(1 - k), odd: a.o[k], tipo, seguiu: a.esc === tipo, res: null });
    tn = VAZIO(); const ok = gravar("tenis", tenisAp); tenis();
    if (!ok) $("#det").textContent = "Este navegador não deixa guardar o registo.";
    $(".apt").scrollIntoView({ block: "center" });
  } else if (b.dataset.rest) {
    const a = tenisAp[b.dataset.i], x = b.dataset.rest;
    if (x === "X") tenisAp.splice(b.dataset.i, 1); else a.res = a.res === x ? null : x;
    gravar("tenis", tenisAp); const y = scrollY; tenis(); scrollTo(0, y);
  } else return false;
  gravar("tenisRascunho", tn); return true;
}
function pintar() {
  $("#linha").hidden = ecra === "tenis";
  if (ecra === "tenis") { $("h1").textContent = document.title = "Ténis"; return tenis(); }
  if (!D) { main.innerHTML = SEM_DADOS; return; }
  $("h1").textContent = document.title = "Mais de " + LINHA[linha];
  $("#linha").textContent = "Mudar para " + LINHA[linha === "25" ? "15" : "25"];
  ({ jogos, registo, teste })[ecra]();
}
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (cliqueTenis(b)) return;
  if (b.dataset.ecra) { ecra = b.dataset.ecra; document.querySelectorAll("nav button").forEach(x => x === b ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")); pintar(); scrollTo(0, 0); }
  else if (b.id === "linha") { linha = linha === "25" ? "15" : "25"; gravar("linha", linha); if (D) pintar(); }
  else if (b.dataset.dia) { dia = b.dataset.dia; jogos(); }
  else if (b.dataset.modo) { modo = b.dataset.modo; gravar("modo", modo); pintar(); $(`[data-modo=${modo}]`).focus({ preventScroll: true }); }
  else if ("repor" in b.dataset) { regra = { ...D.regra }; gravar("regra", null); jogos(); $(".regra").open = true; }
  else if (b.classList.contains("guardar")) {
    const art = b.closest(".jogo"), id = art.dataset.id;
    const k = chave(id);
    if (apostas[k]) delete apostas[k]; else apostas[k] = lerAposta(art);
    const ok = gravar("apostas", apostas);
    const novo = document.createElement("div"); novo.innerHTML = talao(D.jogos.find(j => j.id === id));
    const n = novo.firstElementChild; art.replaceWith(n); vered(n);
    if (!ok) $(".vered", n).textContent = "Este navegador não deixa guardar o registo.";
    $(".guardar", n).focus();
  }
});
document.addEventListener("input", e => {
  const i = e.target;
  if (i.dataset.t) { tn[i.dataset.t][i.dataset.i] = i.value; gravar("tenisRascunho", tn); return verTenis(); }
  if (i.closest(".canhoto")) vered(i.closest(".jogo"));
  if (i.dataset.regra) $("#o-" + i.dataset.regra).textContent = fmt[i.dataset.regra](+i.value);
});
document.addEventListener("change", e => {
  if (e.target.matches(".momento")) return vered(e.target.closest(".jogo"));
  const k = e.target.dataset.regra; if (!k) return;
  regra[k] = +e.target.value; gravar("regra", regra); jogos(); $(".regra").open = true; $(`[data-regra=${k}]`).focus();
});
const SEM_DADOS = '<p class="vazio">Ainda não há dados de futebol. Confirme a ligação à internet; se acabou de instalar, espere que a primeira atualização termine no GitHub.</p>';
const obter = f => fetch("dados/" + f, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
async function iniciar() {
  const [d, h, t] = await Promise.all(["dados.json", "historico.json", "teste.json"].map(obter));
  if (!d) { pintar(); return; }
  D = d; H = h || {}; T = t; regra = { ...D.regra, ...(ler("regra", null) || {}) };
  $("#act").textContent = `Atualizados a ${new Date(D.atualizado).toLocaleString("pt-PT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.`;
  resolver(); pintar();
}
iniciar();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
