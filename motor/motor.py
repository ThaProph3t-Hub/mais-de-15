"""Cálculos: estatísticas das equipas, regra Over 1,5 e probabilidades. Só usa a biblioteca padrão."""
import csv, io, math
from collections import defaultdict
from datetime import datetime

LIGAS = {
    "P1": "Portugal, Primeira Liga", "E0": "Inglaterra, Premier League", "E1": "Inglaterra, Championship",
    "E2": "Inglaterra, League One", "E3": "Inglaterra, League Two",
    "SC0": "Escócia, Premiership", "SC1": "Escócia, Championship", "SC2": "Escócia, League One",
    "SC3": "Escócia, League Two", "D1": "Alemanha, Bundesliga", "D2": "Alemanha, 2. Bundesliga",
    "I1": "Itália, Serie A", "I2": "Itália, Serie B", "SP1": "Espanha, La Liga", "SP2": "Espanha, Segunda",
    "F1": "França, Ligue 1", "F2": "França, Ligue 2", "N1": "Países Baixos, Eredivisie",
    "B1": "Bélgica, Pro League", "T1": "Turquia, Süper Lig", "G1": "Grécia, Super League",
}
# Três regras: golos marcados por jogo, confrontos diretos com 2+ golos, jogos com 2+ golos nos últimos 5
# Regra anterior: jogos com 2+ golos, golos por jogo, jogos em que a equipa marca na 1.ª parte
REGRA = {"gm": 1.0, "h2h": 0.8, "l5": 4, "p15": 0.75, "media": 2.5, "parte1": 0.5}
MIN_JOGOS = 8
MIN_H2H, MAX_H2H = 4, 10
NOMES = ("tres", "anterior", "duas")


def par(casa, fora):
    return "|".join(sorted((casa, fora)))


def sinal_h2h(h):
    """Quanto os confrontos diretos (texto de 0 e 1) se afastam do normal; vale 0 quando não há."""
    n = len(h)
    return (h.count("1") + 0.76 * 6) / (n + 6) - 0.76


def _num(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def ler_csv(texto):
    """Lê um CSV do football-data.co.uk (resultados ou próximos jogos)."""
    jogos = []
    for r in csv.DictReader(io.StringIO(texto.removeprefix("\ufeff").removeprefix("ï»¿"))):
        casa, fora = (r.get("HomeTeam") or "").strip(), (r.get("AwayTeam") or "").strip()
        data = (r.get("Date") or "").strip()
        if not (casa and fora and data):
            continue
        for f in ("%d/%m/%Y", "%d/%m/%y"):
            try:
                dia = datetime.strptime(data, f).date().isoformat()
                break
            except ValueError:
                dia = None
        if not dia:
            continue
        g = [_num(r.get(k)) for k in ("FTHG", "FTAG", "HTHG", "HTAG")]
        g = [None if x is None else int(x) for x in g]
        o = _num(r.get("Avg>2.5")) or _num(r.get("BbAv>2.5")) or _num(r.get("B365>2.5"))
        u = _num(r.get("Avg<2.5")) or _num(r.get("BbAv<2.5")) or _num(r.get("B365<2.5"))
        if not (o and u and o > 1 and u > 1):
            o = u = None
        jogos.append({"div": (r.get("Div") or "").strip(), "d": dia, "t": (r.get("Time") or "").strip(),
                      "h": casa, "a": fora, "ft": g[:2] if None not in g[:2] else None,
                      "ht": g[2:] if None not in g[2:] else None, "o": o, "u": u})
    return jogos


def media(x):
    return sum(x) / len(x)


def p_mais_1(lam):
    return 1 - math.exp(-lam) * (1 + lam)


def p_mais_2(lam):
    return 1 - math.exp(-lam) * (1 + lam + lam * lam / 2)


def mercado(o, u):
    """Probabilidades de 2+ e de 3+ golos nas odds de mais/menos 2,5, sem a margem da casa, e essa margem."""
    if not (o and u):
        return {"15": None, "25": None}, None
    margem = 1 / o + 1 / u
    alvo = (1 / o) / margem
    a, b = 0.05, 12.0
    for _ in range(60):
        m = (a + b) / 2
        if p_mais_2(m) < alvo:
            a = m
        else:
            b = m
    return {"15": p_mais_1((a + b) / 2), "25": alvo}, margem


class Epoca:
    """Acumula os jogos de uma liga numa época e responde só com o que já aconteceu."""

    def __init__(self):
        self.eq = defaultdict(list)
        self.golos = []

    def juntar(self, j):
        (x, y), ht = j["ft"], j["ht"]
        self.eq[j["h"]].append((x, y, ht[0] if ht else None))
        self.eq[j["a"]].append((y, x, ht[1] if ht else None))
        self.golos.append(x + y)

    def equipa(self, nome):
        g = self.eq.get(nome, [])
        if len(g) < MIN_JOGOS:
            return None
        p = [x[2] for x in g if x[2] is not None]
        return {"n": len(g), "p15": media([x[0] + x[1] > 1 for x in g]), "media": media([x[0] + x[1] for x in g]),
                "gm": media([x[0] for x in g]), "gs": media([x[1] for x in g]),
                "parte1": media([x > 0 for x in p]) if p else 0.0,
                "ult": [int(x[0] + x[1] > 1) for x in g[-5:]]}

    def analisar(self, casa, fora, h2h=""):
        H, A = self.equipa(casa), self.equipa(fora)
        if not (H and A):
            return None
        lm, k = media(self.golos), 8
        c = lambda v, n: (v * n + lm / 2 * k) / (n + k)
        lam = (c(H["gm"], H["n"]) * c(A["gs"], A["n"]) + c(A["gm"], A["n"]) * c(H["gs"], H["n"])) / (lm / 2)
        return {"H": H, "A": A, "liga": {"p15": media([x > 1 for x in self.golos]), "media": lm}, "h2h": h2h, "pmod": {"15": p_mais_1(lam), "25": p_mais_2(lam)}}


def cumpre(e, r=REGRA):
    """Que regras o jogo cumpre: 'tres', 'anterior' e, se forem ambas, 'duas'."""
    h = e["h2h"]
    tres = (min(e["H"]["gm"], e["A"]["gm"]) >= r["gm"] and len(h) >= MIN_H2H and h.count("1") / len(h) >= r["h2h"]
            and min(sum(e["H"]["ult"]), sum(e["A"]["ult"])) >= r["l5"])
    ant = all(condicoes(e, r))
    return [n for n, ok in zip(NOMES, (tres, ant, tres and ant)) if ok]


def condicoes(e, r=REGRA):
    return [min(e["liga"]["p15"], e["H"]["p15"], e["A"]["p15"]) >= r["p15"],
            min(e["H"]["media"], e["A"]["media"]) > r["media"],
            min(e["H"]["parte1"], e["A"]["parte1"]) >= r["parte1"]]


def _logit(p):
    p = min(max(p, 0.02), 0.98)
    return math.log(p / (1 - p))


# Pesos iniciais; o teste histórico substitui-os pelos que resultam de jogos reais.
LINHAS = ("25", "15")
PESOS = {"15": {"modelo": [0.55, 0.52, 0.4], "ambos": [0.0, 0.0, 1.0, 0.0]},
         "25": {"modelo": [0.0, 0.5, 0.4], "ambos": [0.0, 0.0, 1.0, 0.0]}}


def probabilidade(pmod, pmer, h2h="", pesos=PESOS["25"]):
    if pmer is None:
        a, b, h = pesos["modelo"]
        z = a + b * _logit(pmod)
    else:
        a, b, c, h = pesos["ambos"]
        z = a + b * _logit(pmod) + c * _logit(pmer)
    return 1 / (1 + math.exp(-z - h * sinal_h2h(h2h)))


def ajustar(X, y, voltas=25, ridge=1.0):
    """Regressão logística pelo método de Newton."""
    n = len(X[0]) + 1
    w = [0.0] * n
    for _ in range(voltas):
        g, H = [0.0] * n, [[0.0] * n for _ in range(n)]
        for x, t in zip(X, y):
            v = [1.0, *x]
            p = 1 / (1 + math.exp(-sum(a * b for a, b in zip(w, v))))
            for i in range(n):
                g[i] += (t - p) * v[i]
                for k in range(n):
                    H[i][k] += p * (1 - p) * v[i] * v[k]
        for i in range(1, n):
            g[i] -= ridge * w[i]
            H[i][i] += ridge
        M = [H[i] + [g[i]] for i in range(n)]
        for i in range(n):
            q = max(range(i, n), key=lambda z: abs(M[z][i]))
            M[i], M[q] = M[q], M[i]
            for r in range(n):
                if r != i:
                    f = M[r][i] / M[i][i]
                    M[r] = [a - f * b for a, b in zip(M[r], M[i])]
        passo = [M[i][n] / M[i][i] for i in range(n)]
        w = [a + b for a, b in zip(w, passo)]
        if max(map(abs, passo)) < 1e-8:
            break
    return w


def percorrer(jogos, confrontos):
    """Passa por uma época de uma liga dia a dia; cada jogo só vê o que aconteceu antes."""
    dias = defaultdict(list)
    for j in jogos:
        if j["ft"]:
            dias[j["d"]].append(j)
    ep, linhas = Epoca(), []
    for d in sorted(dias):
        for j in dias[d]:
            h = confrontos.get(par(j["h"], j["a"]), "")
            e = ep.analisar(j["h"], j["a"], h)
            if e:
                pm, margem = mercado(j["o"], j["u"])
                linhas.append({"div": j["div"], "d": d, "y": {"15": sum(j["ft"]) > 1, "25": sum(j["ft"]) > 2}, "odd": j["o"], "ok": cumpre(e), "s": sinal_h2h(h),
                               "pmod": e["pmod"], "pmer": pm, "margem": margem})
        for j in dias[d]:
            ep.juntar(j)
            k = par(j["h"], j["a"])
            confrontos[k] = (confrontos.get(k, "") + str(int(sum(j["ft"]) > 1)))[-MAX_H2H:]
    return linhas


def resumo(ls, x):
    """x é a linha: '25' ou '15'. Em 2,5 a odd é a média real das casas; em 1,5 é estimada a partir dela."""
    if not ls:
        return None
    r = {"n": len(ls), "certos": sum(l["y"][x] for l in ls)}
    m = [l for l in ls if l["margem"]]
    if m:
        odd = lambda l: l["odd"] if x == "25" else 1 / (l["pmer"][x] * l["margem"])
        r |= {"nMercado": len(m), "certosMercado": media([l["y"][x] for l in m]), "mercado": media([l["pmer"][x] for l in m]),
              "odd": media([odd(l) for l in m]), "retorno": media([(odd(l) if l["y"][x] else 0) - 1 for l in m])}
    return r


def historico(por_epoca):
    """por_epoca: {'2024/25': [jogos de todas as ligas]}. Devolve relatório, pesos e confrontos."""
    linhas, confrontos = [], {}
    for ep, jogos in sorted(por_epoca.items()):
        ligas = defaultdict(list)
        for j in jogos:
            ligas[j["div"]].append(j)
        for js in ligas.values():
            linhas += [{**l, "ep": ep} for l in percorrer(js, confrontos)]
    if not linhas:
        return None, PESOS, confrontos
    pesos, rel = {x: dict(PESOS[x]) for x in LINHAS}, {}
    m = [l for l in linhas if l["margem"]]
    for x in LINHAS:
        if len(linhas) >= 1000:
            pesos[x]["modelo"] = ajustar([[_logit(l["pmod"][x]), l["s"]] for l in linhas], [l["y"][x] for l in linhas])
        if len(m) >= 1000:
            pesos[x]["ambos"] = ajustar([[_logit(l["pmod"][x]), _logit(l["pmer"][x]), l["s"]] for l in m], [l["y"][x] for l in m])

        def grupo(R, c):
            return {k: resumo([l for l in R if l[c] == k], x) for k in sorted({l[c] for l in R})}
        rel[x] = {}
        for n in ("todos", *NOMES):
            R = linhas if n == "todos" else [l for l in linhas if n in l["ok"]]
            rel[x][n] = {"total": resumo(R, x), "epocas": grupo(R, "ep"), "ligas": grupo(R, "div")}
    return rel, pesos, confrontos
