"""웹 글꼴 나누기: Pretendard 원본(src/fonts/*.woff2) → 자주 쓰는 글자(core) + 나머지 조각(ext).

core 는 layout.tsx 가 먼저 받고, ext 는 그 글자가 화면에 있을 때만 브라우저가 받는다(unicode-range).
실행: pip install fonttools brotli && python scripts/fonts/build.py   (10분쯤 걸린다. --css 를 붙이면 CSS 만 다시 만든다)
core 글자는 scripts/fonts/core-chars.txt. 질문·문구에 새로 자주 쓰는 글자가 생기면 여기에 더하고 다시 실행한다.
"""
import io
import sys
from pathlib import Path
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = ROOT / "src/fonts", ROOT / "src/fonts/web"
CSS = ROOT / "src/styles/pretendard-ext.css"
WEIGHTS = {"Regular": "400", "SemiBold": "500 600", "Bold": "700", "ExtraBold": "800"}
KS_STEP, RARE_STEP = 170, 900  # 조각 하나에 넣는 글자 수

core = {ord(c) for c in (Path(__file__).parent / "core-chars.txt").read_text(encoding="utf-8") if c not in "\r\n"} | set(range(0x20, 0x7F)) | {0xA0}
cmap = set(TTFont(SRC / "Pretendard-Regular.woff2").getBestCmap())
core &= cmap


def is_ks(cp):  # KS X 1001 완성형 2,350자 = 실제로 쓰는 한글 대부분
    try:
        return len(chr(cp).encode("euc-kr")) == 2
    except UnicodeEncodeError:
        return False


hangul = [c for c in range(0xAC00, 0xD7A4) if c in cmap and c not in core]
ks, rare = [c for c in hangul if is_ks(c)], [c for c in hangul if not is_ks(c)]
other = sorted(cmap - core - set(hangul))
cut = lambda xs, n: [xs[i : i + n] for i in range(0, len(xs), n)]
chunks = cut(ks, KS_STEP) + cut(rare, RARE_STEP) + [other]
N_KS, N_RARE = len(cut(ks, KS_STEP)), len(cut(rare, RARE_STEP))
CSS_ONLY = "--css" in sys.argv


def chunk_range(i):
    """드문 한글 조각은 처음~끝을 통째로 적는다(CSS 를 줄이려고). 겹치는 자주 쓰는 글자는 뒤에 적은 규칙이 이긴다"""
    cps = chunks[i]
    return f"U+{cps[0]:X}-{cps[-1]:X}" if N_KS <= i < N_KS + N_RARE else ranges(cps)


def ranges(cps):
    out, start, prev = [], cps[0], cps[0]
    for c in cps[1:] + [None]:
        if c is not None and c == prev + 1:
            prev = c
            continue
        out.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
        start = prev = c
    return ",".join(out)


def subset(name, cps, dest):
    opt = Options(flavor="woff2", layout_features=["*"], notdef_outline=True)
    font = TTFont(SRC / f"Pretendard-{name}.woff2")
    s = Subsetter(opt)
    s.populate(unicodes=cps)
    s.subset(font)
    font.flavor = "woff2"
    buf = io.BytesIO()
    font.save(buf)
    dest.write_bytes(buf.getvalue())
    return len(buf.getvalue())


OUT.mkdir(exist_ok=True)
if not CSS_ONLY:
    for f in OUT.glob("*.woff2"):
        f.unlink()
css = ["/* 자동 생성: python scripts/fonts/build.py. 자주 쓰지 않는 글자는 화면에 있을 때만 받는다 */"]
for name, weight in WEIGHTS.items():
    if not CSS_ONLY:
        print(name, "core", len(core), "자", subset(name, sorted(core), OUT / f"core-{name}.woff2") // 1024, "KB")
    sizes = []
    # 드문 글자를 먼저, 자주 쓰는 글자를 나중에 적는다 (겹치면 나중 규칙이 이긴다)
    for i in [*range(N_KS, len(chunks)), *range(N_KS)]:
        cps = chunks[i]
        file = f"ext-{i:02d}-{name}.woff2"
        if not CSS_ONLY:
            sizes.append(subset(name, cps, OUT / file) // 1024)
        css.append(f'@font-face{{font-family:"Pretendard Ext";font-weight:{weight};font-display:swap;src:url("../fonts/web/{file}") format("woff2");unicode-range:{chunk_range(i)}}}')
    print("  ext KB", sizes)
CSS.write_text("\n".join(css) + "\n", encoding="utf-8", newline="\n")
