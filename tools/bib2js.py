"""references.bib의 논문을 data/publications.js로 변환합니다.
사용법: python3 tools/bib2js.py <references.bib 경로>
이미 찾은 DOI는 data/doi.json에서 읽고, 새 논문만 Crossref에서 제목으로 조회합니다."""
import concurrent.futures, difflib, json, pathlib, re, sys, unicodedata, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / "data/doi.json"

def clean(s):
    s = s.replace('{\\"u}', "ü").replace("\\&", "&").replace("---", "—").replace("--", "–").replace("'", "’")
    return re.sub(r"\s+", " ", re.sub(r"[{}]", "", s)).strip()

def norm(s):
    s = unicodedata.normalize("NFKD", re.sub(r"<[^>]+>", "", s)).lower()
    return re.sub(r"[^a-z0-9]", "", s)

def author(a):
    if "," not in a: return a.strip()
    last, first = [x.strip() for x in a.split(",", 1)]
    return " ".join(p[0] + "." for p in first.split()) + " " + last

def entries(text):
    for m in re.finditer(r"@article\{([^,]+),(.*?)\n\}", text, re.S):
        f = {k.lower(): clean(v) for k, v in re.findall(r"^\s*(\w+)\s*=\s*\{(.*)\},?\s*$", m[2], re.M)}
        yield m[1].strip(), f

def lookup(title, journal):
    q = urllib.parse.urlencode({"query.bibliographic": title, "query.container-title": journal, "rows": 5, "select": "DOI,title,container-title"})
    with urllib.request.urlopen("https://api.crossref.org/works?" + q, timeout=30) as r:
        items = json.load(r)["message"]["items"]
    for it in items:
        same = difflib.SequenceMatcher(None, norm(title), norm((it.get("title") or [""])[0])).ratio() > .95
        jr = difflib.SequenceMatcher(None, norm(journal), norm((it.get("container-title") or [""])[0])).ratio() > .7
        if same and jr: return it["DOI"]
    return ""

cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
papers = list(entries(pathlib.Path(sys.argv[1]).read_text()))

def find(item):
    key, f = item
    try: return key, lookup(f["title"], f["journal"])
    except Exception as e: return key, ""

todo = [(k, f) for k, f in papers if not f.get("doi") and k not in cache]
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    for key, doi in pool.map(find, todo):
        if doi: cache[key] = doi
        else: print("no DOI:", key)

out = []
for key, f in papers:
    doi = f.get("doi") or cache.get(key, "")
    where = f.get("volume", "") + (f"({f['number']})" if f.get("number") else "")
    pages = f.get("eid") or f.get("pages", "")
    out.append({"year": int(f["year"]), "title": f["title"], "authors": [author(a) for a in f["author"].split(" and ")],
                "journal": f["journal"], "detail": ", ".join(x for x in (where, pages) if x) or f.get("note", ""), "doi": doi,
                "first": f.get("keywords") == "first"})
out.sort(key=lambda p: (-p["year"], not p["first"], p["title"].lower()))
CACHE.write_text(json.dumps(cache, indent=1, sort_keys=True) + "\n")
(ROOT / "data/publications.js").write_text("// tools/bib2js.py가 만든 파일입니다.\nwindow.PUBLICATIONS = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n")
print(len(out), "articles,", sum(p["first"] for p in out), "first-author,", sum(bool(p["doi"]) for p in out), "with DOI")
assert all((p["authors"][0] == "Y. Hwang") == p["first"] for p in out) and all("Y. Hwang" in p["authors"] for p in out)
