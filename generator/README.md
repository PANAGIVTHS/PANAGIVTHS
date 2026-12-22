# Generator

Everything the profile README shows is built from here.

| what | where it lives | how it's made |
|:--|:--|:--|
| header.gif, about, skills, cards, header.svg | `assets/` on main | by hand, once (below) |
| contributions.gif, stats, activity, repos | `output` branch | daily by `.github/workflows/profile-images.yml` |

Needs Node with Playwright, Python with `fonttools brotli pillow numpy`, and JetBrains Mono
(`FONT_DIR`, default `/usr/share/fonts/truetype/jetbrains-mono`).

```sh
# static panels
cd generator/panels && python3 panels.py ../data.json ../../assets static

# header.gif (doesn't depend on data)
cd generator/widget && node capture4.js w3-header.html /tmp/frH 1520 780 header 30 90 \
  && python3 encode_clean.py /tmp/frH ../../assets/header.gif --colors 32

# what the Action does, locally (fetch_data.py needs GITHUB_TOKEN)
python3 generator/fetch_data.py PANAGIVTHS /tmp/data.json
(cd generator/panels && python3 panels.py /tmp/data.json /tmp/out data)
generator/build_contributions.sh /tmp/data.json /tmp/out/contributions.gif
```

`data.json` here is a snapshot of real data (22 Dec 2026) for local previews; the Action fetches its own.

`widget/engine/` is the pond engine at Pond-In-The-Rain commit 53cdae8. Keep it: the add-ons
(`feeding.js`, `offstage.js`, `widget-chrome.js`, `header-life.js`, `fs-lock.js`) wrap its functions,
and the site's current engine draws with WebGL.
