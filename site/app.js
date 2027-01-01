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
/* Ténis: lista dos jogos do dia com a tip. Compara os dois jogadores por trás (força geral e no piso, pontos ganhos no serviço e na resposta,
   últimos resultados, confronto direto, ranking e idade) e dá uma tip. Medido em 18.534 jogos com odds reais. */
const VAZIO = () => ({ n: ["", ""], piso: "H", b5: false, o: "" });
let tn = ler("tenisTip", null) || VAZIO(), tenisAp = ler("tenis", []), TJ = null, tjFalhou = false;
const simples = n => n.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const acha = n => TJ ? TJ.mapa.get(simples(n)) : undefined;
function probTenis(a, b, piso, b5) {
  const A = TJ.jogadores[a], B = TJ.jogadores[b], c = { H: 3, C: 4, G: 5 }[piso], cinco = b5 && A[1] === "A" ? 1 : 0;
  const d = TJ.h2h[a + "-" + b], inv = TJ.h2h[b + "-" + a], [va, vb] = d ? d.split("-").map(Number) : inv ? inv.split("-").map(Number).reverse() : [0, 0];
  const e = (A[2] - B[2]) / 100, r = Math.log(B[9] / A[9]);
  const v = [e, (A[c] - B[c]) / 100, r, A[6] - B[6], (A[7] - B[7]) * 10, (A[8] - B[8]) * 10, (va - vb) / (va + vb + 3), A[10] && B[10] ? (A[10] - B[10]) / 10 : 0, e * cinco, r * cinco];
  const w = TJ.pesos[A[1] === "A" ? "ATP" : "WTA"];
  return 1 / (1 + Math.exp(-v.reduce((s, x, i) => s + x * w[i], 0)));
}
function analisarTenis() {
  if (!TJ) return { falta: tjFalhou ? "Ainda não há dados de ténis. Espere que a atualização termine no GitHub e volte a abrir." : "A carregar os jogadores." };
  const j = tn.n.map(acha);
  for (const i of [0, 1]) if (j[i] === undefined) return { falta: tn.n[i].trim() ? `"${tn.n[i].trim()}" não está na lista. Escreva o apelido e escolha o nome completo.` : "Escolha os dois jogadores." };
  if (j[0] === j[1]) return { falta: "Escolha dois jogadores diferentes." };
  if (TJ.jogadores[j[0]][1] !== TJ.jogadores[j[1]][1]) return { falta: "Escolha dois homens ou duas mulheres." };
  const p = probTenis(j[0], j[1], tn.piso, tn.b5), i = p >= .5 ? 0 : 1;
  return { pick: TJ.jogadores[j[i]][0], outro: TJ.jogadores[j[1 - i]][0], p: i ? 1 - p : p };
}
let TD = null, TH = {}, diaT = null;
const escritas = {}; // odds já escritas e ainda não registadas
const PISO = { H: "duro", C: "terra batida", G: "relva" };
function dizVale(v, p, o) {
  v.className = "vered"; v.textContent = "";
  if (!o) return;
  const m = minimo(p), bom = o >= m;
  v.classList.add(bom ? "bom" : "mau");
  v.innerHTML = bom ? `Vale a pena, pela nossa conta. A odd exige ${pct(1 / o)} e estimamos ${pct(p)}.<small>Cuidado: no teste, apostar sempre nestes casos perdeu 6%.</small>` : `Não vale a pena. A odd exige ${pct(1 / o)} e estimamos ${pct(p)}.`;
}
function talaoT(j) {
  const a = tenisAp.find(x => x.id === j.id);
  return `<article class="jogo" data-tid="${esc(j.id)}"><div class="corpo"><div class="quando">${[j.t, j.torneio, PISO[j.piso]].filter(Boolean).map(esc).join(", ")}</div>
  <h3>${esc(j.pick)} – ${esc(j.outro)}</h3>
  <div class="duelo"><div style="flex-grow:${Math.round(j.p * 100)}"><b>${pct(j.p)}</b></div><div style="flex-grow:${100 - Math.round(j.p * 100)}">${100 - Math.round(j.p * 100)}%</div></div></div>
  <div class="canhoto"><div>Tip<b class="sug">${esc(j.pick)}</b></div><div>Odd mínima <strong>${num(minimo(j.p))}</strong></div>
  <label>Odd da sua casa<input class="oddJ" inputmode="decimal" autocomplete="off" value="${a ? num(a.odd) : esc(escritas[j.id] || "")}" ${a ? "readonly" : ""}></label>
  <div class="vered" role="status"></div><button class="guardar${a ? " sai" : ""}" data-regj ${a ? "" : "hidden"}>${a ? "Retirar do registo" : "Registar aposta"}</button></div></article>`;
}
function verJogoT(art) {
  const j = TD.jogos.find(x => x.id === art.dataset.tid), o = lerOdd($(".oddJ", art).value);
  dizVale($(".vered", art), j.p, o); $(".guardar", art).hidden = !o;
}
function listaT() {
  if (!TD) return `<p class="vazio">${tjFalhou ? "Ainda não há dados de ténis. Espere que a atualização termine no GitHub e volte a abrir." : "A carregar os jogos."}</p>`;
  let h = "";
  if (TD.semChave) return '<p class="aviso">Falta a chave gratuita da Live Tennis API para aparecerem os jogos do dia. Guarde-a no GitHub com o nome TENIS_KEY.</p>';
  if (TD.erro) h += `<p class="aviso">${TD.erro === "chave" ? "A chave da Live Tennis API não foi aceite. Confirme o segredo TENIS_KEY no GitHub." : "A última atualização dos jogos falhou. Estes podem estar desatualizados."}</p>`;
  const dias = [...new Set([HOJE, ...TD.jogos.map(j => j.d)])].filter(d => d >= HOJE).sort();
  if (!dias.includes(diaT)) diaT = HOJE;
  const doDia = TD.jogos.filter(j => j.d === diaT), pr = doDia.filter(j => !j.ch), ch = doDia.filter(j => j.ch);
  h += `<div class="dias">${dias.map(d => `<button data-diat="${d}" aria-pressed="${d === diaT}">${nomeDia(d)}</button>`).join("")}</div>`;
  h += pr.length ? `<p>${pr.length === 1 ? "1 jogo analisado" : pr.length + " jogos analisados"}, do mais certo ao mais equilibrado. Escreva a odd da sua casa para saber se vale a pena.</p>` + pr.slice(0, 10).map(talaoT).join("")
    : `<p class="vazio">${diaT === HOJE ? "Hoje não há" : "Não há"} jogos ATP ou WTA para analisar.</p>`;
  if (pr.length > 10) h += `<details><summary>Ver os outros ${pr.length - 10} jogos</summary>${pr.slice(10).map(talaoT).join("")}</details>`;
  if (ch.length) h += `<details><summary>Torneios Challenger (${ch.length})</summary>${ch.map(talaoT).join("")}</details>`;
  return h;
}
function verTenis() {
  const a = analisarTenis(), d = $("#det"), b = $("#regT"), o = lerOdd(tn.o);
  $("#sug").textContent = a.falta ? "–" : a.pick; $("#oddT").hidden = !!a.falta; b.hidden = !!a.falta || !o;
  if (a.falta) { dizVale($("#valeT")); d.textContent = a.falta; return; }
  d.textContent = `${pct(a.p)} de probabilidade de ganhar. Odd mínima ${num(minimo(a.p))}.`;
  $("#oddT span").textContent = "Odd para " + a.pick; dizVale($("#valeT"), a.p, o);
}
const opcoesT = () => TJ ? TJ.jogadores.map(j => `<option value="${esc(j[0])}">`).join("") : "";
function tenis() {
  const jog = i => `<label class="nomeT">Jogador ${i + 1}<input data-t="n" data-i="${i}" list="jogs" autocomplete="off" value="${esc(tn.n[i])}"></label>`;
  const f = tenisAp.filter(a => a.res), c = f.filter(a => a.res === "V"), s = c.reduce((t, a) => t + a.odd, 0) - f.length;
  const t = Object.values(TH).filter(x => x.res === "V" || x.res === "D"), tc = t.filter(x => x.res === "V").length;
  let h = `<div id="listaT">${listaT()}</div>
  <details id="outroT"><summary>Comparar outros dois jogadores</summary><datalist id="jogs">${opcoesT()}</datalist>
  <article class="jogo"><div class="corpo">${jog(0)}${jog(1)}
  <div class="opcoes"><label>Piso<select id="piso">${[["H", "Duro"], ["C", "Terra batida"], ["G", "Relva"]].map(([v, t]) => `<option value="${v}" ${tn.piso === v ? "selected" : ""}>${t}</option>`).join("")}</select></label><label class="marca"><input type="checkbox" id="b5" ${tn.b5 ? "checked" : ""}> Homens à melhor de 5 sets</label></div>
  <button class="simples" id="limparT">Limpar</button></div>
  <div class="canhoto"><div role="status">Tip<b id="sug" class="sug"></b><span id="det"></span></div>
  <label id="oddT" hidden><span></span><input data-t="o" inputmode="decimal" autocomplete="off" value="${esc(tn.o)}"></label>
  <div id="valeT" class="vered" role="status"></div><button class="guardar" id="regT" hidden>Registar aposta</button></div></article></details>
  <details><summary>Como decide e quanto acerta</summary><p>Compara a força dos dois, geral e no piso, os pontos que ganham no serviço e na resposta, os últimos resultados, o confronto direto, o ranking e a idade. Não sabe de lesões nem de cansaço.</p>
  <p>Em 18.534 jogos com odds reais (2016 a 2021), a tip acertou em 66,5%; o favorito das casas ganhou em 67,7%. Seguir todas as tips perdeu 6% do apostado, por causa da margem da casa.</p>
  ${t.length ? `<p>Desde que a aplicação começou: ${tc} tips certas em ${t.length} (${pct(tc / t.length)}).</p>` : ""}
  <p>${TJ ? `Dados atualizados a ${new Date(TJ.feito + "T12:00").toLocaleDateString("pt-PT")}. ` : ""}Jogos do dia: Live Tennis API. Resultados: TennisMyLife e Jeff Sackmann, Tennis Abstract (CC BY-NC-SA 4.0). Uso pessoal, não comercial.</p></details>
  <h2>As suas apostas de ténis</h2>`;
  if (!tenisAp.length) h += "<p>Ainda não registou nenhuma. O resultado aparece sozinho um ou dois dias depois do jogo, ou pode marcá-lo aqui.</p>";
  else {
    if (f.length) h += `<p>${c.length} ${c.length === 1 ? "certa" : "certas"} em ${f.length}. Saldo de <b>${sinal(s)}</b> ${Math.abs(s) === 1 ? "unidade" : "unidades"}, apostando 1 unidade em cada jogo.</p>`;
    h += `<div class="rolo">${tenisAp.map((a, i) => `<div class="apt"><div><b>${esc(a.pick)}</b> a ${num(a.odd)}, contra ${esc(a.outro)}<small>${nomeDia(a.d, 1)}${a.p ? `, ${pct(a.p)}, ${a.odd >= minimo(a.p) ? "valia a pena" : "não valia a pena"}` : ""}</small></div><div class="acoes"><button data-rest="V" data-i="${i}" aria-pressed="${a.res === "V"}">Ganhou</button><button data-rest="D" data-i="${i}" aria-pressed="${a.res === "D"}">Perdeu</button><button data-rest="X" data-i="${i}">Retirar</button></div></div>`).join("")}</div>`;
  }
  const aberto = $("#outroT") && $("#outroT").open;
  main.innerHTML = h; $("#outroT").open = !!aberto; verTenis(); document.querySelectorAll("[data-tid]").forEach(verJogoT);
  if (!TJ && !tjFalhou) Promise.all(["tenis.json", "tenis_jogos.json", "tenis_hist.json"].map(obter)).then(([x, d, th]) => {
    if (x && x.h2h && d) { TJ = x; TJ.mapa = new Map(x.jogadores.map((j, i) => [simples(j[0]), i])); TD = d; TH = th || {}; } else tjFalhou = true;
    let mudou = false;
    for (const a of tenisAp) if (!a.res && a.id && TH[a.id] && "VD".includes(TH[a.id].res || "-")) { a.res = TH[a.id].res; mudou = true; }
    if (mudou) gravar("tenis", tenisAp);
    if (ecra === "tenis") tenis();
  });
}
function escreverTenis(i) {
  if (i.dataset.t === "n") { tn.n[i.dataset.i] = i.value; tn.o = ""; $("#oddT input").value = ""; } else tn.o = i.value;
  gravar("tenisTip", tn); verTenis();
}
function cliqueTenis(b) {
  if (b.dataset.diat) { diaT = b.dataset.diat; tenis(); $(`[data-diat="${diaT}"]`).focus({ preventScroll: true }); }
  else if ("regj" in b.dataset) {
    const art = b.closest("[data-tid]"), j = TD.jogos.find(x => x.id === art.dataset.tid), i = tenisAp.findIndex(x => x.id === j.id);
    if (i >= 0) tenisAp.splice(i, 1); else tenisAp.unshift({ id: j.id, d: j.d, pick: j.pick, outro: j.outro, odd: lerOdd($(".oddJ", art).value), p: j.p, res: null });
    const ok = gravar("tenis", tenisAp), abertos = [...main.querySelectorAll("details")].map(d => d.open), y = scrollY;
    tenis(); main.querySelectorAll("details").forEach((d, n) => d.open = abertos[n]); scrollTo(0, y);
    const n = $(`[data-tid="${CSS.escape(j.id)}"]`); $(".guardar", n).focus({ preventScroll: true });
    if (!ok) $(".vered", n).textContent = "Este navegador não deixa guardar o registo.";
  } else if (b.id === "limparT") { tn = VAZIO(); tenis(); $("[data-t=n]").focus(); }
  else if (b.id === "regT") {
    const a = analisarTenis();
    tenisAp.unshift({ d: HOJE, pick: a.pick, outro: a.outro, odd: lerOdd(tn.o), p: a.p, res: null });
    tn = VAZIO(); const ok = gravar("tenis", tenisAp); tenis();
    if (!ok) $("#det").textContent = "Este navegador não deixa guardar o registo.";
    $(".apt").scrollIntoView({ block: "center" });
  } else if (b.dataset.rest) {
    const a = tenisAp[b.dataset.i], x = b.dataset.rest;
    if (x === "X") tenisAp.splice(b.dataset.i, 1); else a.res = a.res === x ? null : x;
    gravar("tenis", tenisAp); const y = scrollY; tenis(); scrollTo(0, y);
  } else return false;
  gravar("tenisTip", tn); return true;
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
  if (i.dataset.t) return escreverTenis(i);
  if (i.classList.contains("oddJ")) { const t = i.closest("[data-tid]"); escritas[t.dataset.tid] = i.value; return verJogoT(t); }
  if (i.closest(".canhoto")) vered(i.closest(".jogo"));
  if (i.dataset.regra) $("#o-" + i.dataset.regra).textContent = fmt[i.dataset.regra](+i.value);
});
document.addEventListener("change", e => {
  if (e.target.id === "piso" || e.target.id === "b5") { tn.piso = $("#piso").value; tn.b5 = $("#b5").checked; gravar("tenisTip", tn); return verTenis(); }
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
