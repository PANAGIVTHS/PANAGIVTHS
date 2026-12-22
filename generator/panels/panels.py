"""Broadsheet panels for the profile README: GitHub's dark colours, one koi-amber accent,
square panels with a 1px border, '+' corner marks, [ BRACKETED ] labels, dot leaders, monospace.

    python3 panels.py DATA.json OUT_DIR [static|data|all]

static: header, about, skills and the project cards (no numbers in them; live on main).
data:   stats, activity and repos, built from DATA.json (fetch_data.py writes it; the daily Action
        publishes them to the `output` branch)."""
import datetime as dt, json, os, re, sys, textwrap
from gen import esc, font_b64

BG, LINE, MUTED, TEXT, SOFT, ACC = "#010409", "#30363d", "#7d8590", "#e6edf3", "#b1bac4", "#f5a35c"
MONO = "M,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"
W, HALF = 880, 435
G = "https://github.com/PANAGIVTHS/"


def svg(w, h, body, title):
    txt = re.sub(r"<[^>]+>", "", body).replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"')
    light = "".join(re.findall(r'class="L"[^>]*>([^<]*)<', body))
    ff = f"@font-face{{font-family:M;src:url(data:font/woff2;base64,{font_b64('M', txt)})}}"
    if light:
        ff += f"@font-face{{font-family:L;src:url(data:font/woff2;base64,{font_b64('L', light)})}}"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{esc(title)}">'
            f'<title>{esc(title)}</title><style>{ff}svg{{font-family:{MONO}}}text{{white-space:pre}}.L{{font-family:L,{MONO}}}'
            f'@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}}}</style>{body}</svg>')


def panel(x, y, w, h, label=None, right=None):
    s = f'<rect x="{x + .5}" y="{y + .5}" width="{w - 1}" height="{h - 1}" fill="{BG}" stroke="{LINE}"/>'
    s += f'<text x="{x + 6}" y="{y + 14}" font-size="10" fill="{ACC}">+</text><text x="{x + w - 13}" y="{y + 14}" font-size="10" fill="{ACC}">+</text>'
    if label:
        s += f'<text x="{x + 22}" y="{y + 15}" font-size="10.5" letter-spacing="1.6" fill="{MUTED}">[ {esc(label)} ]</text>'
    if right:
        s += f'<text x="{x + w - 22}" y="{y + 15}" text-anchor="end" font-size="10.5" letter-spacing="1.6" fill="{MUTED}">{esc(right)}</text>'
    return s


# ======================= static panels =======================
ABOUT = ("I'm an Electrical and Computer Engineering student at the University of Thessaly, interested in GPU, CPU architectu"
         're and graphics. My largest project so far is a GPU I built from scratch in SystemVerilog. It runs C programs on an'
         " FPGA and draws straight to a screen. I like understanding how things work under the hood, and the best way I've fo"
         'und to do that is to build them myself.')
SKILLS = [("HARDWARE", ["SystemVerilog", "Verilog", "RISC-V", "AXI4", "Vivado", "Vitis HLS", "Verilator", "timing closure"]),
          ("PARALLEL & GPU", ["CUDA", "multi-GPU", "OpenMP", "pthreads", "Nsight", "perf", "Intel Advisor"]),
          ("SOFTWARE", ["C", "C++", "Python", "Linux kernel", "FUSE", "OpenGL", "GNU Radio", "JavaScript"])]
# slug, course, title, description, tags (the README links each card to its repo)
CARDS = [("gpgpu", "ECE338", "GPGPU on an FPGA", "A SIMT processor from scratch: 32 RISC-V lanes in lockstep, a coalescing AXI4 path to DDR, and C kernels that draw straight to HDMI.", ["SystemVerilog", "RISC-V", "AXI4"]),
         ("fpga", "ECE333", "FPGA drivers", "Drivers for a seven-segment display, UART, VGA and an SPI accelerometer, each written from scratch and run on the board.", ["Verilog", "Vivado"]),
         ("cv32e40p", "ECE494", "Faster CV32E40P", "Removing forwarding paths from an open RISC-V core to win FPGA timing: 66.8 → 73.2 MHz, about 9% faster on most benchmarks.", ["SystemVerilog", "Vivado"]),
         ("nbody", "ECE415", "CUDA N-body, 2910× faster", "A galaxy simulator taken from one CPU core to four Tesla K80 GPUs, one measured optimisation at a time.", ["CUDA", "OpenMP"]),
         ("airgap", "ECE455", "Leaking data through DDR", "A user-space program modulates DDR bus activity; an SDR two metres away decodes an AES key from the radio noise.", ["C", "SDR", "GNU Radio"]),
         ("threads", "ECE321", "A user-level thread runtime", "Coroutines on ucontext grown into a preemptive thread library with a timer-driven scheduler and its own semaphores.", ["C", "ucontext"])]
# languages by repository, picked by hand (the API's primary language misses CUDA and counts mod packs)
LANGS = [("C", 5), ("Python", 4), ("Verilog", 2), ("CUDA", 1), ("C++", 1), ("Rust", 1), ("Assembly", 1), ("JavaScript", 1), ("TeX", 1)]
LANG_COL = {"C": "#e8743b", "Python": "#7f9fbd", "Verilog": "#c9433a", "CUDA": "#e6dfd1", "C++": "#d9a07a", "Rust": "#b0703e",
            "Assembly": "#eeb44a", "JavaScript": "#f2d460", "TeX": "#8fa66a"}


def static_panels():
    out = {}
    b = panel(0, 0, W, 140, right="[ ECE · UNIVERSITY OF THESSALY ]")
    b += f'<text class="L" x="28" y="76" font-size="34" fill="{TEXT}">Panagiotis Tsogkas</text>'
    b += f'<text x="30" y="106" font-size="14" fill="{ACC}">@PANAGIVTHS</text>'
    b += f'<text x="{W - 28}" y="106" text-anchor="end" font-size="12" fill="{SOFT}">GPU and processor architecture</text>'
    out["header.svg"] = svg(W, 140, b, "Panagiotis Tsogkas, @PANAGIVTHS: Electrical and Computer Engineering, University of Thessaly")

    # 12.5px JetBrains Mono is 7.5px a character: 100 characters leave a wide right margin
    lines = textwrap.wrap(ABOUT, 100)
    h = 44 + len(lines) * 21 + 16
    b = panel(0, 0, W, h, label="ABOUT")
    for i, ln in enumerate(lines):
        b += f'<text x="24" y="{50 + i * 21}" font-size="12.5" fill="{SOFT}">{esc(ln)}</text>'
    out["about.svg"] = svg(W, h, b, "About: " + ABOUT)

    char, b, y = 7.2, "", 44  # 12px
    for name, pills in SKILLS:
        b += f'<text x="24" y="{y + 15}" font-size="10.5" letter-spacing="1.6" fill="{MUTED}">{esc(name)}</text>'
        x = 170
        for k, p in enumerate(pills):
            w = len(p) * char + 24
            if x + w > W - 24:
                x, y = 170, y + 32
            primary = k < 3  # the first few in each group are the ones used most
            b += f'<rect x="{x}" y="{y}" width="{w:.0f}" height="22" rx="11" fill="{"#21170d" if primary else "#161b22"}" stroke="{ACC if primary else LINE}" stroke-opacity="{.75 if primary else 1}"/>'
            b += f'<text x="{x + 12}" y="{y + 15}" font-size="12" fill="{ACC if primary else TEXT}">{esc(p)}</text>'
            x += w + 8
        y += 40
    h = y + 6
    b = panel(0, 0, W, h, label="SKILLS", right="MOST USED FIRST") + b
    out["skills.svg"] = svg(W, h, b, "Skills. " + " ".join(f"{n}: {', '.join(p)}." for n, p in SKILLS))

    ch = 168
    for slug, course, title, desc, tags in CARDS:
        b = panel(0, 0, HALF, ch, label=course)
        b += f'<text class="L" x="24" y="52" font-size="20" fill="{TEXT}">{esc(title)}</text>'
        for i, ln in enumerate(textwrap.wrap(desc, 58)[:3]):
            b += f'<text x="24" y="{80 + i * 18}" font-size="11" fill="{SOFT}">{esc(ln)}</text>'
        x = 24
        for t in tags:
            s = f"[ {t} ]"
            b += f'<text x="{x}" y="{ch - 18}" font-size="11" fill="{ACC}">{esc(s)}</text>'
            x += len(s) * 6.6 + 10
        b += f'<text x="{HALF - 22}" y="{ch - 18}" text-anchor="end" font-size="11" fill="{MUTED}">view repo →</text>'
        out[f"card-{slug}.svg"] = svg(HALF, ch, b, f"{title} ({course}): {desc}")
    return out


# ======================= data panels =======================
REPO_NAMES = {"ECE433-Computer-Graphics": "ECE433 · graphics", "ECE415-High-Performance-Computing": "ECE415 · HPC",
              "GPGPU": "ECE338 · GPGPU", "ECE340-Embedded-Systems": "ECE340 · embedded",
              "ECE494-Microprocessor-Design": "ECE494 · CPU design", "ECE455-Hardware-Security": "ECE455 · security",
              "ECE318-Operating-Systems": "ECE318 · OS", "ECE321-Concurrent-Programming": "ECE321 · concurrency",
              "ECE219-Computer-Organization": "ECE219 · MIPS", "Pond-In-The-Rain": "Pond-In-The-Rain"}


def repo_label(name):
    if name in REPO_NAMES:
        return REPO_NAMES[name]
    m = re.match(r"(ECE\d+)-(.*)", name)
    s = f"{m[1]} · {m[2].replace('-', ' ').lower()}" if m else name
    return s if len(s) <= 19 else s[:18] + "…"


def top_repos(repos):
    """{repo: commits} -> the six with the most commits, as [(label, commits)]."""
    top = sorted(repos.items(), key=lambda kv: (-kv[1], kv[0]))[:6]
    return [(repo_label(k), n) for k, n in top]


def calendar_stats(cal):
    """Numbers derived from the contribution calendar: the last 365 days ending at its last day."""
    start = dt.date.fromisoformat(cal["start"])
    days = [(start + dt.timedelta(i), n) for i, n in enumerate(cal["counts"])][-365:]
    weekday = [0] * 7
    for d, n in days:
        weekday[d.weekday()] += n
    longest = run = 0
    for _, n in days:
        run = run + 1 if n else 0
        longest = max(longest, run)
    current = 0
    for k, (_, n) in enumerate(reversed(days)):
        if n:
            current += 1
        elif k:  # an empty today doesn't break the streak yet
            break
    return {"total": sum(n for _, n in days), "active": sum(1 for _, n in days if n), "weekday": weekday,
            "longest": longest, "current": current, "busiest": max(n for _, n in days)}


def plural(n, word):
    return f"{n} {word}{'' if n == 1 else 's'}"


def data_panels(data):
    c = calendar_stats(data["calendar"])
    out = {}
    h = 214
    stats = [("contributions, last 12 months", str(c["total"])), ("days with contributions", str(c["active"])),
             ("public repositories", str(data["public_repos"])), ("stars", str(data["stars"])),
             ("languages", str(len(LANGS))), ("focus", "GPU · RTL · systems")]
    lw = 420
    b = panel(0, 0, lw, h, label="GITHUB")
    for r, (k, v) in enumerate(stats):
        y = 52 + r * 25
        lead = "." * max(3, 44 - len(k) - len(v))
        b += f'<text x="24" y="{y}" font-size="12"><tspan fill="{SOFT}">{esc(k)}</tspan><tspan fill="#484f58"> {lead} </tspan><tspan fill="{TEXT if r < 5 else ACC}">{esc(v)}</tspan></text>'
    x0 = lw + 10
    b += panel(x0, 0, W - x0, h, label="LANGUAGES", right="BY REPOSITORY")
    tot = sum(n for _, n in LANGS)
    bx, bw, by = x0 + 24, W - x0 - 48, 46
    cur = bx
    for lang, n in LANGS:
        seg = bw * n / tot
        b += f'<rect x="{cur:.1f}" y="{by}" width="{max(seg - 2, 1):.1f}" height="8" rx="2" fill="{LANG_COL[lang]}"/>'
        cur += seg
    for k, (lang, n) in enumerate(LANGS):
        col, row = k % 2, k // 2
        x, y = bx + col * (bw / 2), 86 + row * 24
        b += f'<circle cx="{x + 4}" cy="{y - 4}" r="4" fill="{LANG_COL[lang]}"/><text x="{x + 16}" y="{y}" font-size="12" fill="{SOFT}">{esc(lang)}</text>'
        b += f'<text x="{x + bw / 2 - 18}" y="{y}" text-anchor="end" font-size="12" fill="{MUTED}">{round(n / tot * 100)}%</text>'
    out["stats.svg"] = svg(W, h, b, f"GitHub: {c['total']} contributions in the last 12 months on {c['active']} days, {data['public_repos']} public repositories, "
                           f"{data['stars']} stars, {len(LANGS)} languages. Languages by repository: " + ", ".join(f"{l} {round(n / tot * 100)}%" for l, n in LANGS))

    wd = list(zip(["mon", "tue", "wed", "thu", "fri", "sat", "sun"], c["weekday"]))
    b = panel(0, 0, HALF, h, label="WHEN I COMMIT", right="LAST 12 MONTHS")
    mx = max(1, max(n for _, n in wd))
    base, top = 150, 52
    bw = (HALF - 48) / 7
    for k, (d, n) in enumerate(wd):
        bh, x, hi = (base - top) * n / mx, 24 + k * bw, n == mx
        b += f'<rect x="{x + 8:.1f}" y="{base - bh:.1f}" width="{bw - 16:.1f}" height="{bh:.1f}" rx="2" fill="{ACC if hi else "#3d444d"}"/>'
        b += f'<text x="{x + bw / 2:.1f}" y="{base - bh - 6:.1f}" text-anchor="middle" font-size="10" fill="{TEXT if hi else MUTED}">{n}</text>'
        b += f'<text x="{x + bw / 2:.1f}" y="{base + 16}" text-anchor="middle" font-size="10.5" fill="{SOFT if hi else MUTED}">{d}</text>'
    b += f'<line x1="24" y1="{base + 28}" x2="{HALF - 24}" y2="{base + 28}" stroke="{LINE}"/>'
    # columns sized for two-digit streaks: "longest streak 12 days" is ~136px wide
    for x, lab, val in [(24, "longest streak", plural(c["longest"], "day")), (180, "current", plural(c["current"], "day")), (300, "busiest day", str(c["busiest"]))]:
        b += f'<text x="{x:.1f}" y="{base + 48}" font-size="10" fill="{MUTED}">{esc(lab)} <tspan font-size="11" fill="{ACC}">{esc(val)}</tspan></text>'
    out["activity.svg"] = svg(HALF, h, b, "When I commit, last 12 months: " + ", ".join(f"{d} {n}" for d, n in wd) +
                              f". Longest streak {plural(c['longest'], 'day')}, current streak {plural(c['current'], 'day')}, busiest day {c['busiest']} contributions.")

    repos = top_repos(data["repos"])
    b = panel(0, 0, HALF, h, label="MOST COMMITS", right="LAST 12 MONTHS")
    mx = max([1] + [n for _, n in repos])
    for k, (name, n) in enumerate(repos):
        y = 52 + k * 26
        b += f'<text x="24" y="{y}" font-size="11.5" fill="{SOFT}">{esc(name)}</text>'
        bx, bwid = 170, HALF - 170 - 60
        b += f'<rect x="{bx}" y="{y - 8}" width="{bwid}" height="6" rx="2" fill="#161b22"/><rect x="{bx}" y="{y - 8}" width="{bwid * n / mx:.1f}" height="6" rx="2" fill="{ACC if k == 0 else "#6e7681"}"/>'
        b += f'<text x="{HALF - 24}" y="{y}" text-anchor="end" font-size="11" fill="{TEXT}">{n}</text>'
    out["repos.svg"] = svg(HALF, h, b, "Most commits in the last 12 months: " + ", ".join(f"{r} {n}" for r, n in repos))
    return out


def main():
    data_path, out_dir = sys.argv[1], sys.argv[2]
    which = sys.argv[3] if len(sys.argv) > 3 else "all"
    os.makedirs(out_dir, exist_ok=True)
    files = {}
    if which in ("static", "all"):
        files.update(static_panels())
    if which in ("data", "all"):
        files.update(data_panels(json.load(open(data_path))))
    for name, s in files.items():
        with open(os.path.join(out_dir, name), "w") as f:
            f.write(s)
        print(f"{name:20s} {len(s) / 1024:6.1f} KB")


if __name__ == "__main__":
    main()
