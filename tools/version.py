# 올리기 전에 실행합니다: python3 tools/version.py
# 두 HTML의 js·css 주소에 버전을 붙여, 브라우저가 저장해 둔 예전 파일을 쓰지 않게 합니다.
import pathlib, re, time
v = time.strftime("%Y%m%d%H%M")
for f in ("index.html", "ko/index.html"):
    p = pathlib.Path(__file__).parent.parent / f
    p.write_text(re.sub(r'((?:src|href)="\.\.?/[^"?]+\.(?:js|css))(?:\?v=\d+)?"', rf'\1?v={v}"', p.read_text()))
