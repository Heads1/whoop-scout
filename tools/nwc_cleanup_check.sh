#!/bin/bash
# NWC-EVENT (REMOVE: delete with the rest of the event code, last)
# Lists every NWC-EVENT marker and the manifest, then flags NWC-looking files or code that the manifest/markers miss.
#   tools/nwc_cleanup_check.sh            # report + exit 1 if anything is flagged
#   tools/nwc_cleanup_check.sh --quiet    # only the flags (and the summary line)
set -u
cd "$(dirname "$0")/.."
MANIFEST=notes/nwc/CLEANUP.md
QUIET=0; [ "${1:-}" = "--quiet" ] && QUIET=1
[ -f "$MANIFEST" ] || { echo "missing $MANIFEST"; exit 2; }
if [ $QUIET = 0 ]; then
  echo "== manifest files"; ls -1 notes/nwc/*.md
  echo; echo "== NWC-EVENT markers per file"
  rg -c 'NWC-EVENT' --glob '!android/app/src/main/assets/www/**' --glob '!apk/**' --glob '!node_modules/**' --glob '!notes/nwc/**' --glob '!tools/nwc_cleanup_check.sh' . | sed 's#^\./##' | sort | awk -F: '{printf "%5d  %s\n", $2, $1; t+=$2} END {printf "%5d  TOTAL\n", t}'
  echo
fi
python3 - "$MANIFEST" "$QUIET" <<'PY'
import re, subprocess, sys, os
manifest, quiet = sys.argv[1], sys.argv[2] == '1'
text = open(manifest, encoding='utf-8').read()
def brace(s):
    m = re.search(r'\{([^{}]*)\}', s)
    if not m: return [s]
    out = []
    for alt in m.group(1).split(','):
        out += brace(s[:m.start()] + alt + s[m.end():])
    return out
pats = []
for tok in re.findall(r'`([^`]+)`', text):
    if '/' not in tok and not re.search(r'\.(js|css|html|py|sh|json|md|webp|flac|java|png)$', tok): continue
    for t in brace(tok.strip()):
        t = t.strip()
        rx = re.escape(t).replace(r'\*\*', '.*').replace(r'\*', '[^/]*')
        pats.append(re.compile(r'(^|/)' + rx + ('' if t.endswith('/') or '*' in t else r'$') + ('' if not t.endswith('/') else '')))
def covered(path):
    return any(p.search(path) for p in pats)
files = subprocess.run(['git', 'ls-files', '-co', '--exclude-standard'], capture_output=True, text=True).stdout.split('\n')
SKIP = ('android/app/src/main/assets/www/', 'apk/', 'dex/', 'art-src/', 'item-art-clean/', 'tools/shotkit/shots', 'notes/region-drones/', 'notes/daily-challenges/', 'notes/gym-icon/', 'notes/friends-probe/', 'android/app/src/main/res/')
PATH_RX = re.compile(r'nwc|webleed|bleedwing|crocs|foam_?finger|champs|\bnewc\b', re.I)
CODE_RX = re.compile(r'nwc|\bnewc\b|webleed|bleedwing|craftsman|northeast whoop|whoop champs|foam ?finger|\bcrocs\b|red-pill|red-corner', re.I)
TEXT_EXT = ('.js', '.css', '.html', '.java', '.py', '.sh', '.json', '.xml', '.gradle', '.mjs')
flags = []
marker_files = set()
for f in files:
    if not f or f.startswith(SKIP) or not os.path.isfile(f): continue
    if f in ('notes/nwc/CLEANUP.md', 'tools/nwc_cleanup_check.sh'): continue
    if PATH_RX.search(f) and not covered(f):
        flags.append(f'asset/path not in manifest: {f}')
    if not f.endswith(TEXT_EXT): continue
    try: lines = open(f, encoding='utf-8', errors='replace').read().split('\n')
    except Exception: continue
    marks = [i for i, l in enumerate(lines) if 'NWC-EVENT' in l]
    if marks:
        marker_files.add(f)
        if not covered(f): flags.append(f'has NWC-EVENT markers but is not in the manifest: {f}')
    hits = [i for i, l in enumerate(lines) if CODE_RX.search(l) and 'NWC-EVENT' not in l]
    if not hits: continue
    if f.endswith('.json'):
        if not covered(f): flags.append(f'NWC-looking JSON (no comments possible) not in manifest: {f} line {hits[0]+1}')
        continue
    whole = any(i < 6 and 'CLAUSE' not in lines[i] and re.search(r'NWC-EVENT \((REMOVE|KEEP)', lines[i]) for i in marks) and f.startswith(('tools/', 'notes/'))
    whole = whole or any('whole file' in lines[i] for i in marks)
    if whole:
        if not covered(f): flags.append(f'whole-file marker but not in manifest: {f}')
        continue
    # CSS style ranges
    ranges, start = [], None
    for i in marks:
        l = lines[i]
        if 'NWC-EVENT BEGIN' in l: start = i
        elif 'NWC-EVENT END' in l and start is not None: ranges.append((start, i)); start = None
    for i in hits:
        if any(a <= i <= b for a, b in ranges): continue
        if any(0 <= i - m <= 80 for m in marks): continue
        flags.append(f'NWC-looking code with no NWC-EVENT marker above it: {f}:{i+1}: {lines[i].strip()[:90]}')
        break  # one flag per file is enough to find it; fix, re-run for the next
for f in sorted(marker_files):
    pass
print(f'markers in {len(marker_files)} files; manifest patterns: {len(pats)}')
if flags:
    print('\nFLAGGED (' + str(len(flags)) + '):')
    for x in flags: print('  - ' + x)
    sys.exit(1)
print('OK: every NWC-looking path is in the manifest and every NWC-looking code block has a marker.')
PY
