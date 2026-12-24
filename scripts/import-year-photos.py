# scripts/import-year-photos.py
# Fotos por ano da Wikimedia Commons (arquivos com licença livre), em passos que podem ser repetidos:
#   python3 scripts/import-year-photos.py listar  <pasta-de-trabalho>   metadados dos arquivos (API MediaWiki)
#   python3 scripts/import-year-photos.py casar   <pasta-de-trabalho>   cruza com as cartas -> candidatos.json
# SITUAÇÃO: em 24/12/2026 a API respondeu 429 no começo da listagem (2 categorias lidas, 169 na fila) e o trabalho parou ali.
# Nenhuma foto saiu deste script ainda; baixar, recortar no rosto e conferir as folhas de contato dependem da listagem.
# A pasta de trabalho fica FORA do repositório. Cada passo retoma de onde parou.
#
# Regras:
#  - API: um pedido a cada 2 s, uma conexão, gzip, User-Agent genérico. Resposta 403, 429 ou desafio encerra o script.
#  - Licença: só domínio público, CC0, CC BY, CC BY-SA e Free Art License. Ficam fora NC (o jogo vende moedas) e ND (a
#    foto é recortada).
#  - Pessoa: a categoria do próprio jogador ou o nick no nome do arquivo. Ano: a data em que a foto foi tirada (campo
#    de data do arquivo); a data de envio não vale.
#  - Por que não a Liquipedia: as fotos de evento conferidas lá são "permission", autorizadas só para ela, e a API respondeu
#    429 em 24/12/2026.
import gzip
import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://commons.wikimedia.org/w/api.php"
AGENT = "PlayerPhotoIndexer/1.0 (fan game photo credits; MediaWiki API; 1 request per 2s)"
INTERVAL = 2.2
# Árvores de categoria percorridas e a profundidade em cada uma.
TREES = {
    "Category:Counter-Strike players": 2,
    "Category:Counter-Strike: Global Offensive Major Championships": 2,
    "Category:Counter-Strike teams": 2,
    "Category:Counter-Strike 2": 1
}
FREE = re.compile(r"^(cc0.*|cc by(-sa)? \d\.\d.*|public domain|pd.*|fal|free art.*)$")


def load(path, default=None):
    if not os.path.exists(path):
        return default
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def save(path, value):
    with open(path + ".tmp", "w", encoding="utf-8") as handle:
        json.dump(value, handle, ensure_ascii=False)
    os.replace(path + ".tmp", path)


def call(params):
    """Um pedido à API. Queda de rede tenta de novo com espera maior; recusa do site encerra."""
    request = urllib.request.Request(f"{API}?{urllib.parse.urlencode({'format': 'json', **params})}", headers={"User-Agent": AGENT, "Accept-Encoding": "gzip"})
    for attempt in range(4):
        time.sleep(INTERVAL if attempt == 0 else 20 * attempt)
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                body = response.read()
        except urllib.error.HTTPError as error:
            if error.code in (401, 403, 429):
                sys.exit(f"o site recusou ({error.code}): parar e registrar o que falta")
            continue
        except OSError:
            continue
        data = json.loads(gzip.decompress(body) if body[:2] == b"\x1f\x8b" else body)
        if "error" in data:
            sys.exit(f"erro da API: {data['error']}")
        return data
    sys.exit("sem resposta depois de 4 tentativas; rodar de novo retoma daqui")


def list_files(work):
    path = os.path.join(work, "wikimedia.json")
    state = load(path, {"queue": [[title, depth, []] for title, depth in TREES.items()], "seen": {}, "files": {}, "info": {}})
    while state["queue"]:
        title, depth, _ = state["queue"][0]
        if state["seen"].get(title, -1) < depth:
            more = {}
            while True:
                data = call({"action": "query", "list": "categorymembers", "cmtitle": title, "cmtype": "file|subcat", "cmlimit": 500, **more})
                for member in data["query"]["categorymembers"]:
                    if member["ns"] == 14 and depth > 0:
                        state["queue"].append([member["title"], depth - 1, []])
                    elif member["ns"] == 6:
                        state["files"].setdefault(member["title"], [])
                        if title not in state["files"][member["title"]]:
                            state["files"][member["title"]].append(title)
                more = data.get("continue")
                if not more:
                    break
            state["seen"][title] = depth
        state["queue"].pop(0)
        save(path, state)
    print(f"{len(state['seen'])} categorias, {len(state['files'])} arquivos", flush=True)
    pending = [title for title in state["files"] if title not in state["info"]]
    while pending:
        batch, pending = pending[:50], pending[50:]
        more = {}
        while True:
            data = call({"action": "query", "titles": "|".join(batch), "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 1280,
                         "iiextmetadatafilter": "DateTimeOriginal|LicenseShortName|LicenseUrl|Artist|ImageDescription|Categories|Credit", **more})
            for page in data["query"]["pages"].values():
                if page.get("imageinfo"):
                    state["info"][page["title"]] = page["imageinfo"][0]
            more = data.get("continue")
            if not more:
                break
        for title in batch:
            state["info"].setdefault(title, None)
        save(path, state)
    print(f"{sum(1 for value in state['info'].values() if value)} arquivos com metadados")


def norm(text):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", text).encode("ascii", "ignore").decode().lower())


def plain(value):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]*>", " ", value or ""))).strip()


def shot_year(meta):
    """Ano em que a foto foi tirada; None quando o arquivo não diz ou diz mais de um."""
    years = set(re.findall(r"(?<!\d)(20[012]\d)(?!\d)", plain(meta.get("DateTimeOriginal", {}).get("value"))))
    return int(years.pop()) if len(years) == 1 else None


def person_in(category):
    """Nick da categoria de um jogador: "Category:Rain (Counter-Strike player)" -> "rain"."""
    return norm(re.sub(r"\s*\([^)]*\)\s*$", "", category.removeprefix("Category:")))


def candidates_for(state, cards):
    """Arquivos livres com pessoa E ano provados, por carta. Quem escolhe entre eles, olhando a foto, é uma pessoa."""
    by_nick = {}
    for card in cards:
        for nick in {norm(card["nickname"]), norm(card["baseId"])}:
            by_nick.setdefault(nick, {})[card["id"]] = card
    stats = {"sem metadados": 0, "licença não serve": 0, "sem jogador": 0, "sem ano": 0, "sem carta nesse ano": 0}
    found = []
    for title, categories in state["files"].items():
        info = state["info"].get(title)
        if not info:
            stats["sem metadados"] += 1
            continue
        meta = info.get("extmetadata", {})
        licence = plain(meta.get("LicenseShortName", {}).get("value"))
        if not FREE.match(licence.lower()):
            stats["licença não serve"] += 1
            continue
        # O nick no nome do arquivo só vale no começo ("FlameZ 2024.jpg"): no meio pode ser legenda de outra pessoa.
        first = norm(re.split(r"[\s_(]", title.removeprefix("File:").rsplit(".", 1)[0])[0])
        people = ({person_in(category) for category in categories} | {first}) & by_nick.keys()
        if not people:
            stats["sem jogador"] += 1
            continue
        year = shot_year(meta)
        if not year:
            stats["sem ano"] += 1
            continue
        matches = [card for nick in sorted(people) for card in by_nick[nick].values() if card["year"] == year]
        if not matches:
            stats["sem carta nesse ano"] += 1
        for card in matches:
            found.append({"card": card["id"], "baseId": card["baseId"], "year": year, "team": card["teamId"], "title": title, "categories": categories,
                          "license": licence, "author": plain(meta.get("Artist", {}).get("value")), "description": plain(meta.get("ImageDescription", {}).get("value")),
                          "page": info.get("descriptionurl"), "thumb": info.get("thumburl") or info.get("url")})
    return found, stats


def match(work):
    state = load(os.path.join(work, "wikimedia.json"))
    if not state or state["queue"] or len(state["info"]) < len(state["files"]):
        sys.exit("a listagem não terminou: rodar o passo listar antes")
    cards = []
    for name in ("players.game.json", "players.expansion.game.json"):
        cards += load(os.path.join(ROOT, "src/lib/data/cs", name))
    found, stats = candidates_for(state, cards)
    save(os.path.join(work, "candidatos.json"), found)
    print(stats)
    print(f"{len(found)} candidatos para {len({entry['card'] for entry in found})} cartas")


if __name__ == "__main__":
    steps = {"listar": list_files, "casar": match}
    if len(sys.argv) != 3 or sys.argv[1] not in steps:
        sys.exit("uso: import-year-photos.py listar|casar <pasta-de-trabalho>")
    os.makedirs(sys.argv[2], exist_ok=True)
    steps[sys.argv[1]](sys.argv[2])
