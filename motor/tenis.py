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
    saida, h2h, falhas, recentes = [], {}, [], {}
    perto = (hoje - timedelta(days=25)).isoformat()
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
            if j["d"] >= perto:
                recentes[chave(j["w"]), chave(j["l"])] = j["d"]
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
    return {"feito": hoje.isoformat(), "ultimoTorneio": ultimo, "falhas": falhas, "pesos": base["pesos"], "jogadores": saida, "h2h": h2h}, recentes


# ---- Jogos do dia ----

def prob(dados, i, j, piso, b5):
    """Probabilidade de o jogador i ganhar a j. A aplicação faz a mesma conta em app.js (probTenis)."""
    A, B = dados["jogadores"][i], dados["jogadores"][j]
    c, cinco = {"H": 3, "C": 4, "G": 5}[piso], int(b5 and A[1] == "A")
    va, vb = 0, 0
    if f"{i}-{j}" in dados["h2h"]:
        va, vb = map(int, dados["h2h"][f"{i}-{j}"].split("-"))
    elif f"{j}-{i}" in dados["h2h"]:
        vb, va = map(int, dados["h2h"][f"{j}-{i}"].split("-"))
    e, r = (A[2] - B[2]) / 100, math.log(B[9] / A[9])
    v = [e, (A[c] - B[c]) / 100, r, A[6] - B[6], (A[7] - B[7]) * 10, (A[8] - B[8]) * 10, (va - vb) / (va + vb + 3),
         (A[10] - B[10]) / 10 if A[10] and B[10] else 0.0, e * cinco, r * cinco]
    return 1 / (1 + math.exp(-sum(x * w for x, w in zip(v, dados["pesos"]["ATP" if A[1] == "A" else "WTA"]))))


class Nomes:
    """Encontra um jogador mesmo que o nome venha abreviado ou com a ordem trocada."""

    def __init__(self, jogadores):
        self.certo, self.solto = {}, {}
        for i, j in enumerate(jogadores):
            k = chave(j[0])
            p = k.split()
            self.certo[j[1], k] = i
            self.solto.setdefault((j[1], "".join(sorted(p))), set()).add(i)
            for n in range(1, len(p)):
                self.solto.setdefault((j[1], "".join(p[n:]) + "," + p[0][0]), set()).add(i)

    def achar(self, circuito, nome):
        k = chave(nome)
        p = k.split()
        if (circuito, k) in self.certo:
            return self.certo[circuito, k]
        if len(p) < 2:
            return None
        t = ["".join(sorted(p))]
        if len(p[0]) == 1:
            t.append("".join(p[1:]) + "," + p[0])
        elif len(p[-1]) == 1:
            t.append("".join(p[:-1]) + "," + p[-1])
        else:
            t += ["".join(p[n:]) + "," + p[0][0] for n in range(1, len(p))]
        for x in t:
            s = self.solto.get((circuito, x), set())
            if len(s) == 1:
                return next(iter(s))
        return None


SLAMS = re.compile(r"australian open|roland garros|french open|wimbledon|us open", re.I)


def jogos_do_dia(fixtures, dados, agora, fuso):
    """fixtures: lista da Live Tennis API. Devolve os jogos com probabilidade e quantos ficaram de fora."""
    from datetime import datetime
    nomes, saida, fora, vistos = Nomes(dados["jogadores"]), [], 0, set()
    limite = (agora.date() + timedelta(days=3)).isoformat()
    for f in fixtures:
        a, b = f.get("player1_name") or "", f.get("player2_name") or ""
        if f.get("status") not in ("scheduled", "live", None) or not a or not b or "/" in a + b or f["id"] in vistos:
            continue
        vistos.add(f["id"])
        dia, hora = f.get("event_date"), ""
        if f.get("start_time"):
            t = datetime.fromisoformat(f["start_time"].replace("Z", "+00:00"))
            t = t.astimezone(fuso) if t.tzinfo else t
            dia, hora = t.date().isoformat(), t.strftime("%H:%M")
        if not dia or not agora.date().isoformat() <= dia <= limite:
            continue
        for c in (["A"] if f.get("gender") == "men" else ["W"] if f.get("gender") == "women" else ["A", "W"]):
            i, j = nomes.achar(c, a), nomes.achar(c, b)
            if i is not None and j is not None and i != j:
                break
        else:
            fora += 1
            continue
        s = (f.get("surface") or "").lower()
        piso = "C" if "clay" in s else "G" if "grass" in s else "H"
        torneio = f.get("tournament") or ""
        p = prob(dados, i, j, piso, c == "A" and bool(SLAMS.search(torneio)) and not f.get("is_qualifying"))
        if p < 0.5:
            i, j, p = j, i, 1 - p
        saida.append({"id": str(f["id"]), "d": dia, "t": hora, "torneio": torneio, "piso": piso if s else "", "c": c,
                      "ch": "challenger" in (f.get("tour") or "").lower() or f.get("_tour") == "challenger",
                      "pick": dados["jogadores"][i][0], "outro": dados["jogadores"][j][0], "p": round(p, 4)})
    return sorted(saida, key=lambda x: (x["d"], -x["p"])), fora


def resolver(hist, recentes, hoje):
    """Preenche quem ganhou nas tips passadas. recentes: {(vencedor, vencido): data de início do torneio}."""
    for x in hist.values():
        if x["res"] is None and x["d"] <= hoje.isoformat():
            a, b, d = chave(x["pick"]), chave(x["outro"]), date.fromisoformat(x["d"])
            for par, r in (((a, b), "V"), ((b, a), "D")):
                if par in recentes and 0 <= (d - date.fromisoformat(recentes[par])).days <= 15:
                    x["res"] = r
            if x["res"] is None and (hoje - d).days > 10:
                x["res"] = "X"
