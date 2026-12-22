#!/usr/bin/env bash
# What .github/workflows/profile-images.yml runs, from the repo root:
# fetch the data, build the panels, build or keep contributions.gif, check, publish to `output`.
#
# env: LOGIN      GitHub user (fetch_data.py needs GITHUB_TOKEN)
#      OUT        empty work folder for the files to publish
#      BUILD_GIF  yes | no | auto (auto: rebuild on Mondays, or when `output` has no GIF yet;
#                 otherwise keep the one already published)
#      DATA_JSON  use this data file instead of fetching (local tests)
#      PUBLISH    0 to build the commit as the local branch output-local without pushing (local tests)
set -euo pipefail
: "${OUT:?}" "${BUILD_GIF:=auto}" "${PUBLISH:=1}"
mkdir -p "$OUT"

if [ -n "${DATA_JSON:-}" ]; then cp "$DATA_JSON" "$OUT/data.json"
else python3 generator/fetch_data.py "${LOGIN:?}" "$OUT/data.json"; fi

(cd generator/panels && python3 panels.py "$OUT/data.json" "$OUT" data)

old_gif=0
if git fetch -q --depth=1 origin output 2>/dev/null && git cat-file -e FETCH_HEAD:contributions.gif 2>/dev/null; then old_gif=1; fi
case "$BUILD_GIF" in
  yes) gif=1 ;;
  no) gif=0 ;;
  auto) if [ "$old_gif" = 0 ] || [ "$(date -u +%u)" = 1 ]; then gif=1; else gif=0; fi ;;
  *) echo "BUILD_GIF must be yes, no or auto"; exit 1 ;;
esac
if [ "$gif" = 1 ]; then
  generator/build_contributions.sh "$OUT/data.json" "$OUT/contributions.gif"
elif [ "$old_gif" = 1 ]; then
  git show FETCH_HEAD:contributions.gif > "$OUT/contributions.gif"; echo "kept the published contributions.gif"
else
  echo "warning: no contributions.gif yet; run with BUILD_GIF=yes"
fi

for f in stats.svg activity.svg repos.svg; do test -s "$OUT/$f" || { echo "missing $f"; exit 1; }; done
if [ -f "$OUT/contributions.gif" ]; then
  size=$(stat -c %s "$OUT/contributions.gif"); echo "contributions.gif: $size bytes"
  [ "$size" -lt 10000000 ] || { echo "contributions.gif is over 10 MB"; exit 1; }
fi
# one commit on an orphan branch in a throwaway worktree, force-pushed over `output`
# (PUBLISH=0 builds the same commit as the local branch output-local and doesn't push)
printf '# output\n\nBuilt by .github/workflows/profile-images.yml on main and force-pushed as one commit.\nDo not commit here.\n' > "$OUT/README.md"
wt=$(mktemp -d)
trap 'git worktree remove --force "$wt" 2>/dev/null; git branch -D ci-output >/dev/null 2>&1; rm -rf "$wt"' EXIT
git worktree add -q --detach "$wt"
commit=$(cd "$wt" && git checkout -q --orphan ci-output && git rm -rfq . && cp "$OUT"/* . && git add -A \
  && git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
       commit -qm "Profile images for $(date -u +%F)" && git rev-parse HEAD)
if [ "$PUBLISH" = 1 ]; then
  git push -q --force origin "$commit:refs/heads/output"
  echo "published $commit to output"
else
  git branch -f output-local "$commit"
  echo "PUBLISH=0: built $commit as output-local, not pushed"
fi
