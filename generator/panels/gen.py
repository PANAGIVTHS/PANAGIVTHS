"""Shared helpers for the SVG panels: XML escaping and JetBrains Mono subsets embedded as woff2."""
import base64, functools, io, os
from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT_DIR = os.environ.get("FONT_DIR", "/usr/share/fonts/truetype/jetbrains-mono")
FONT_SRC = {"M": os.path.join(FONT_DIR, "JetBrainsMono-Regular.ttf"),
            "L": os.path.join(FONT_DIR, "JetBrainsMono-Light.ttf")}


def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


@functools.lru_cache(maxsize=None)
def _font_b64(path, chars):
    font = TTFont(path, recalcTimestamp=False)  # same bytes every build, no churn in git
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["kern"]  # no ligatures: "->" and "==" stay as typed
    opts.name_IDs, opts.notdef_outline, opts.hinting = [], True, False
    sub = subset.Subsetter(opts)
    sub.populate(text=chars)
    sub.subset(font)
    buf = io.BytesIO()
    font.flavor = "woff2"
    font.save(buf)
    return base64.b64encode(buf.getvalue()).decode()


def font_b64(font, text):
    """woff2 subset of FONT_SRC[font] holding just the characters in text, base64-encoded."""
    return _font_b64(FONT_SRC[font], "".join(sorted(set(text + " "))))
