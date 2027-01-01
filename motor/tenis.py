"""Ténis: compara dois jogadores (força, piso, estatísticas, últimos resultados, confronto direto, ranking).
Só guarda números calculados; os resultados originais são de TennisMyLife (uso pessoal, não comercial)."""
import csv, io, math, re, unicodedata
from datetime import date, timedelta

PISOS = {"Hard": "H", "Carpet": "H", "Clay": "C", "Grass": "G"}
VARS = ("elo", "elopiso", "rank", "forma", "servico", "resposta", "h2h", "idade", "elo5", "rank5")


# A base antiga e a atual escrevem alguns nomes de forma diferente
IGUAIS = {"yunchaokete bu": "bu yunchaokete", "albert ramos vinolas": "albert ramos", "khumoyun sultanov": "khumoun sultanov",
          "abdullah shelbayh": "abedallah shelbayh", "soonwoo kwon": "soon woo kwon", "roberto cid subervi": "roberto cid"}


def _n(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def chave(nome):
    s = unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode().lower()
    s = " ".join(re.sub(r"[^a-z ]", " ", re.sub(r"['’`]", "", s)).split())
    return IGUAIS.get(s, s)


def ler(texto):
    js, vistos = [], set()
    for r in csv.DictReader(io.StringIO(texto.removeprefix("\ufeff"))):
        w, l, d = (r.get("winner_name") or "").strip(), (r.get("loser_name") or "").strip(), (r.get("tourney_date") or "").split(".")[0]
        if not (w and l and re.fullmatch(r"\d{8}", d)):
            continue
        k = (r.get("tourney_id"), chave(w), chave(l), r.get("round"))
        if k in vistos or re.search(r"W/?O|DEF|RET|Walk|ABN|unfinished", r.get("score") or "", re.I):
            continue
        vistos.add(k)
        js.append({"k": k, "d": f"{d[:4]}-{d[4:6]}-{d[6:]}", "m": _n(r.get("match_num")) or 0, "s": PISOS.get(r.get("surface"), "H"),
                   "b5": str(r.get("best_of") or "").startswith("5"), "nivel": r.get("tourney_level"), "w": w, "l": l,
                   "J": [{"rk": _n(r.get(p + "_rank")), "id": _n(r.get(p + "_age")), "sp": _n(r.get(q + "_svpt")),
                          "sg": (_n(r.get(q + "_1stWon")) or 0) + (_n(r.get(q + "_2ndWon")) or 0)} for p, q in (("winner", "w"), ("loser", "l"))]})
    return js


def novo(nome):
    return {"n": nome, "e": 1500.0, "s": {"H": 1500.0, "C": 1500.0, "G": 1500.0}, "j": 0, "js": {"H": 0, "C": 0, "G": 0},
            "f": 0.0, "sv": 0.0, "rt": 0.0, "rk": None, "nasc": None, "u": ""}


class Estado:
    def __init__(self, dados=None):
        self.p = (dados or {}).get("p", {})
        self.h = (dados or {}).get("h", {})

    def dados(self):
        return {"p": self.p, "h": self.h}

    def jogador(self, nome):
        k = chave(nome)
        if k not in self.p:
            self.p[k] = novo(nome)
        return k, self.p[k]

    def h2h(self, a, b):
        """Vitórias de a e de b entre si."""
        v = self.h.get("|".join(sorted((a, b))), [0, 0])
        return v if a < b else v[::-1]

    def variaveis(self, a, b, piso, b5, rk=None):
        A, B = self.p[a], self.p[b]
        ra, rb = rk or (A["rk"], B["rk"])
        if not (ra and rb):
            return None
        va, vb = self.h2h(a, b)
        e, r = (A["e"] - B["e"]) / 100, math.log(rb / ra)
        idade = (A["nasc"] - B["nasc"]) / 10 if A["nasc"] and B["nasc"] else 0.0  # positivo: a é mais novo
        return [e, (A["s"][piso] - B["s"][piso]) / 100, r, A["f"] - B["f"], (A["sv"] - B["sv"]) * 10, (A["rt"] - B["rt"]) * 10,
                (va - vb) / (va + vb + 3), idade, e * b5, r * b5]

    def juntar(self, j):
        (a, A), (b, B) = self.jogador(j["w"]), self.jogador(j["l"])
        if a == b:
            return
        s, (ja, jb) = j["s"], j["J"]
        q = 1 - 1 / (1 + 10 ** ((B["e"] - A["e"]) / 400))  # surpresa do resultado
        A["f"] += 0.12 * (q - A["f"])
        B["f"] += 0.12 * (-q - B["f"])
        # estatísticas de pontos, corrigidas pelo nível do adversário e comparadas com a média do circuito
        if ja["sp"] and jb["sp"] and ja["sp"] >= 20 and jb["sp"] >= 20:
            x, y = ja["sg"] / ja["sp"] - 0.62, jb["sg"] / jb["sp"] - 0.62
            sa, ra, sb, rb = A["sv"], A["rt"], B["sv"], B["rt"]
            A["sv"] += 0.06 * (x + rb - sa); B["rt"] += 0.06 * (sa - x - rb)
            B["sv"] += 0.06 * (y + ra - sb); A["rt"] += 0.06 * (sb - y - ra)
        ka, kb = 250 / (A["j"] + 5) ** 0.4, 250 / (B["j"] + 5) ** 0.4
        A["e"] += ka * q; B["e"] -= kb * q
        q = 1 - 1 / (1 + 10 ** ((B["s"][s] - A["s"][s]) / 400))
        ka, kb = 250 / (A["js"][s] + 5) ** 0.4, 250 / (B["js"][s] + 5) ** 0.4
        A["s"][s] += ka * q; B["s"][s] -= kb * q
        ano = int(j["d"][:4]) + (int(j["d"][5:7]) - 1) / 12
        for X, y in ((A, ja), (B, jb)):
            X["j"] += 1; X["js"][s] += 1; X["u"] = max(X["u"], j["d"])
            X["rk"] = y["rk"] or X["rk"]
            if y["id"]:
                X["nasc"] = ano - y["id"]
        v = self.h.setdefault("|".join(sorted((a, b))), [0, 0])
        v[0 if a < b else 1] += 1


def ordenar(js):
    vistos, r = set(), []
    for j in sorted(js, key=lambda j: (j["d"], j["m"])):
        if j["k"] not in vistos:
            vistos.add(j["k"]); r.append(j)
    return r


def atualizar(buscar, base, hoje):
    """buscar(caminho) devolve o texto de um CSV ou None. Junta à base os resultados desde 2025."""
    saida, h2h, falhas = [], {}, []
    desde = (hoje - timedelta(days=540)).isoformat()
    ultimo = ""
    for t, c, ficheiros, curso in (("atp", "A", ("{}.csv", "{}_challenger.csv"), "ongoing_tourneys.csv"),
                                   ("wta", "W", ("{}_wta.csv",), "wta_ongoing_tourneys.csv")):
        js = []
        for caminho in [f.format(a) for a in range(2025, hoje.year + 1) for f in ficheiros] + [curso]:
            txt = buscar(caminho)
            novos = ler(txt) if txt else []
            if not novos:
                falhas.append(caminho)
                if caminho == ficheiros[0].format(hoje.year - 1):
                    raise RuntimeError("faltam os resultados de " + caminho)
            js += novos
        est = Estado(base[t])
        for j in ordenar(j for j in js if j["d"] > base["ate"] and j["d"] <= hoje.isoformat()):
            est.juntar(j)
        ativos = sorted((k for k, p in est.p.items() if p["u"] >= desde and p["j"] >= 10), key=lambda k: est.p[k]["rk"] or 9999)
        pos = {k: len(saida) + i for i, k in enumerate(ativos)}
        for k in ativos:
            p = est.p[k]
            ultimo = max(ultimo, p["u"])
            saida.append([p["n"], c, *(round(x) for x in (p["e"], p["s"]["H"], p["s"]["C"], p["s"]["G"])),
                          *(round(p[x], 4) for x in ("f", "sv", "rt")), int(p["rk"] or 500), round(p["nasc"], 1) if p["nasc"] else None])
        for k, (va, vb) in est.h.items():
            a, b = k.split("|")
            if a in pos and b in pos:
                h2h[f"{pos[a]}-{pos[b]}"] = f"{va}-{vb}"
    return {"feito": hoje.isoformat(), "ultimoTorneio": ultimo, "falhas": falhas, "pesos": base["pesos"], "jogadores": saida, "h2h": h2h}
