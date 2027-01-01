"""Corre todos os dias no GitHub: descarrega dados, aplica a regra e grava os ficheiros que a aplicação lê."""
import json, os, sys, time, urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
from motor import (LIGAS, LINHAS, MAX_H2H, MIN_H2H, MIN_JOGOS, NOMES, PESOS, REGRA, Epoca, cumpre, historico, ler_csv,
                   mercado, par, probabilidade)

BASE = os.environ.get("BASE_DADOS", "https://www.football-data.co.uk").rstrip("/")
DESTINO = Path(os.environ.get("DESTINO", Path(__file__).parent.parent / "site" / "dados"))
AGORA = (datetime.fromisoformat(os.environ["AGORA"]) if os.environ.get("AGORA")
         else datetime.now(ZoneInfo("Europe/Lisbon")).replace(tzinfo=None))
HOJE = AGORA.date()
EPOCAS_TESTE, POR_DIA = 10, 5
VERSAO = 2  # muda quando o teste histórico tem de ser refeito


def buscar(caminho, tentativas=3, base=BASE):
    for n in range(tentativas):
        try:
            pedido = urllib.request.Request(f"{base}/{caminho}", headers={"User-Agent": "over15-app-pessoal/1.0"})
            with urllib.request.urlopen(pedido, timeout=30) as r:
                bruto = r.read()
            try:
                return bruto.decode("utf-8-sig")
            except UnicodeDecodeError:
                return bruto.decode("latin-1")
        except Exception as erro:
            falha = erro
            if getattr(erro, "code", None) == 404:
                break
            if not base.startswith("file:"):
                time.sleep(2 * (n + 1))
    print(f"  sem {caminho}: {falha}", file=sys.stderr)
    return None


def ler(nome, vazio):
    f = DESTINO / nome
    return json.loads(f.read_text("utf-8")) if f.exists() else vazio


def gravar(nome, dados):
    DESTINO.mkdir(parents=True, exist_ok=True)
    tmp = DESTINO / (nome + ".tmp")
    tmp.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), "utf-8")
    tmp.replace(DESTINO / nome)


def epoca_de(ano):
    return f"{ano % 100:02d}{(ano + 1) % 100:02d}", f"{ano}/{(ano + 1) % 100:02d}"


def epoca(ano):
    codigo, _ = epoca_de(ano)
    jogos = {}
    for div in LIGAS:
        txt = buscar(f"mmz4281/{codigo}/{div}.csv")
        if txt:
            jogos[div] = ler_csv(txt)
            for j in jogos[div]:
                j["div"] = div
        if not BASE.startswith("file:"):
            time.sleep(0.4)
    return jogos


def arred(x):
    return {k: arred(v) for k, v in x.items()} if isinstance(x, dict) else round(x, 4) if isinstance(x, float) else x


def main():
    ano = HOJE.year if HOJE.month >= 7 else HOJE.year - 1
    print("Época atual")
    atual = epoca(ano)
    proximos = buscar("fixtures.csv")
    if not atual or proximos is None:
        sys.exit("Não foi possível obter os dados. Os anteriores mantêm-se.")

    teste = ler("teste.json", None)
    confrontos = ler("confrontos.json", None)
    if not teste or not confrontos or teste.get("versao") != VERSAO or teste.get("epoca") != ano or date.fromisoformat(teste["feito"]) < HOJE - timedelta(days=30):
        print("Teste histórico")
        por_epoca = {}
        for a in range(ano - EPOCAS_TESTE, ano):
            js = [j for v in epoca(a).values() for j in v]
            if js:
                por_epoca[epoca_de(a)[1]] = js
        rel, pesos, confrontos = historico(por_epoca)
        if rel:
            teste = arred({"feito": HOJE.isoformat(), "versao": VERSAO, "epoca": ano, "pesos": pesos, **rel})
            gravar("teste.json", teste)
            gravar("confrontos.json", confrontos)
    pesos = teste["pesos"] if teste else PESOS

    confrontos = dict(confrontos or {})
    acumulado = {}
    for div, js in atual.items():
        acumulado[div] = Epoca()
        for j in sorted((j for j in js if j["ft"] and j["d"] <= HOJE.isoformat()), key=lambda j: j["d"]):
            acumulado[div].juntar(j)
            k = par(j["h"], j["a"])
            confrontos[k] = (confrontos.get(k, "") + str(int(sum(j["ft"]) > 1)))[-MAX_H2H:]

    feitos = {(j["div"], j["d"], j["h"], j["a"]) for js in atual.values() for j in js if j["ft"]}
    jogos, vistos, sem_dados = [], set(), 0
    for j in ler_csv(proximos):
        chave = (j["div"], j["d"], j["h"], j["a"])
        if j["d"] < HOJE.isoformat() or j["div"] not in acumulado or chave in vistos or chave in feitos:
            continue
        vistos.add(chave)
        e = acumulado[j["div"]].analisar(j["h"], j["a"], confrontos.get(par(j["h"], j["a"]), ""))
        if not e:
            sem_dados += 1
            continue
        pm, _ = mercado(j["o"], j["u"])
        p = {"p" + x: probabilidade(e["pmod"][x], pm[x], e["h2h"], pesos[x]) for x in LINHAS}
        jogos.append({"id": "|".join(chave), "div": j["div"], "d": j["d"], "t": j["t"], "h": j["h"], "a": j["a"],
                      "liga": e["liga"], "H": e["H"], "A": e["A"], "h2h": e["h2h"], **p, "r": cumpre(e)})
    jogos.sort(key=lambda x: (x["d"], -x["p25"]))

    # Histórico: grava-se já de véspera, porque o GitHub pode atrasar a atualização da manhã.
    # Até ao próprio dia as escolhas podem ser melhoradas; depois disso nunca mais mudam.
    hist = {d: v for d, v in ((d, [x for x in v if x["div"] in LIGAS and "p25" in x]) for d, v in ler("historico.json", {}).items()) if v}
    hoje, hora = HOJE.isoformat(), AGORA.strftime("%H:%M")
    for dia in sorted({j["d"] for j in jogos}):
        if dia == hoje and dia in hist:
            continue
        livres = [j for j in jogos if j["d"] == dia and (dia > hoje or not j["t"] or j["t"] > hora)]
        esc = {}
        for n in NOMES:  # os melhores de cada regra, para as poder comparar
            for j in [j for j in livres if n in j["r"]][:POR_DIA]:
                esc.setdefault(j["id"], {k: j[k] for k in ("id", "div", "t", "h", "a", "p25", "p15")} | {"r": [], "res": None})["r"].append(n)
        if esc:
            hist[dia] = list(esc.values())
        else:
            hist.pop(dia, None)

    resultados = {(j["div"], j["h"], j["a"]): j for js in atual.values() for j in js if j["ft"]}
    for dia, es in hist.items():
        for x in es:
            if x["res"] is None:
                r = resultados.get((x["div"], x["h"], x["a"]))
                if r and abs((date.fromisoformat(r["d"]) - date.fromisoformat(dia)).days) <= 2:
                    x["res"] = r["ft"]
                elif HOJE - date.fromisoformat(dia) > timedelta(days=10):
                    x["res"] = "adiado"
    gravar("historico.json", {d: [arred(x) for x in v] for d, v in sorted(hist.items())})

    desde = (HOJE - timedelta(days=120)).isoformat()
    ultimo = max((j["d"] for js in atual.values() for j in js if j["ft"]), default=None)
    gravar("dados.json", {
        "atualizado": AGORA.isoformat(timespec="minutes"), "ultimoResultado": ultimo, "regra": REGRA, "minJogos": MIN_JOGOS, "minH2H": MIN_H2H,
        "ligas": {d: LIGAS[d] for d in atual}, "falhas": [LIGAS[d] for d in LIGAS if d not in atual], "semDados": sem_dados,
        "jogos": [arred(j) for j in jogos],
        "resultados": {"|".join((j["div"], j["d"], j["h"], j["a"])): j["ft"]
                       for js in atual.values() for j in js if j["ft"] and j["d"] >= desde}})
    print(f"{len(jogos)} jogos analisados;", ", ".join(f"{n}: {sum(n in j['r'] for j in jogos)}" for n in NOMES))


def fixtures_tenis(chave_api):
    """Jogos de singulares de hoje em diante, na Live Tennis API (plano gratuito: 100 pedidos por dia)."""
    api = os.environ.get("BASE_JOGOS", "https://api.livetennisapi.com/api/public/v1/fixtures")
    todos = []
    for tour in ("atp", "wta", "challenger"):
        for pagina in range(4):
            url = f"{api}?tour={tour}&draw=singles&limit=100&offset={pagina * 100}"
            pedido = urllib.request.Request(url, headers={"Authorization": f"Bearer {chave_api}", "User-Agent": "over15-app-pessoal/1.0"})
            with urllib.request.urlopen(pedido, timeout=30) as r:
                linhas = json.loads(r.read())["data"]
            todos += [{**x, "_tour": tour} for x in linhas]
            time.sleep(2.2)
            if len(linhas) < 100:
                break
    return todos


def main_tenis():
    """Se uma parte falhar, a aplicação continua com os dados anteriores."""
    import tenis
    fonte = os.environ.get("BASE_TENIS", "https://stats.tennismylife.org/data").rstrip("/")
    dados, hist, agora = ler("tenis.json", None), ler("tenis_hist.json", {}), AGORA.isoformat(timespec="minutes")
    velho = not dados or dados.get("versao") != 2 or AGORA - datetime.fromisoformat(dados["quando"]) > timedelta(hours=5)
    if velho:
        def csv_tenis(caminho):
            txt = buscar(caminho, base=fonte)
            if not fonte.startswith("file:"):
                time.sleep(1)
            return txt
        base = json.loads((Path(__file__).parent / "tenis_base.json").read_text("utf-8"))
        dados, recentes = tenis.atualizar(csv_tenis, base, HOJE)
        dados = {"versao": 2, "quando": agora, **dados}
        gravar("tenis.json", dados)
        tenis.resolver(hist, recentes, HOJE)
        print(f"Ténis: {len(dados['jogadores'])} jogadores, último torneio começado a {dados['ultimoTorneio']}")

    chave_api = os.environ.get("TENIS_KEY", "").strip()
    antes = ler("tenis_jogos.json", {"jogos": []})
    if not chave_api:
        gravar("tenis_jogos.json", {"quando": agora, "semChave": True, "fora": 0, "jogos": []})
        print("::warning::Ténis: falta a chave TENIS_KEY para ter os jogos do dia")
    else:
        try:
            jogos, fora = tenis.jogos_do_dia(fixtures_tenis(chave_api), dados, AGORA, ZoneInfo("Europe/Lisbon"))
            gravar("tenis_jogos.json", {"quando": agora, "fora": fora, "jogos": jogos})
            for j in jogos:  # a tip fica gravada antes do jogo e depois já não muda
                if not j["ch"] and (not j["t"] or f"{j['d']}T{j['t']}" > agora):
                    hist[j["id"]] = {"d": j["d"], "pick": j["pick"], "outro": j["outro"], "p": j["p"], "res": None}
            print(f"Ténis: {len(jogos)} jogos analisados, {fora} sem dados de um dos jogadores")
        except Exception as erro:
            codigo = getattr(erro, "code", None)
            gravar("tenis_jogos.json", {**antes, "erro": "chave" if codigo in (401, 403) else "ligação"})
            print(f"::warning::Ténis: jogos do dia não atualizados ({type(erro).__name__} {codigo or ''})")
    desde = (HOJE - timedelta(days=200)).isoformat()
    gravar("tenis_hist.json", {k: v for k, v in hist.items() if v["d"] >= desde})


if __name__ == "__main__":
    main()
    try:
        main_tenis()
    except Exception as erro:
        print(f"::warning::Ténis não atualizado: {erro}")
