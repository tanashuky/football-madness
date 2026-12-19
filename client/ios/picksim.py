# Kullanilabilir simulatorler arasindan bir iPhone secer. Girdi: `xcrun simctl list devices available -j` (stdin).
# Kullanim: picksim.py [ana surum, or. 27] [adda gecmesi gereken metin, or. Duo]  ->  "<udid>\t<ad>\t<calisma zamani>"
import json
import re
import sys

want = sys.argv[1] if len(sys.argv) > 1 else ''
needle = sys.argv[2] if len(sys.argv) > 2 else ''
devices = json.load(sys.stdin)['devices']


def version(key):
    m = re.search(r'iOS-(\d+)(?:-(\d+))?(?:-(\d+))?$', key)
    return tuple(int(x or 0) for x in m.groups()) if m else None


runtimes = sorted([(version(k), k) for k in devices if version(k)], reverse=True)
if want:
    runtimes = [r for r in runtimes if r[0][0] == int(want)]


def score(name):
    # duz numarali modeller once (iPhone 17, iPhone 17 Pro); katlanir, SE, mini, Air, Plus, Max sona
    m = re.match(r'^iPhone (\d+)( Pro)?$', name)
    if m:
        return (2, int(m.group(1)), 1 if m.group(2) else 0)
    m = re.match(r'^iPhone (\d+)', name)
    return (1, int(m.group(1)), 0) if m else (0, 0, 0)


for ver, key in runtimes:
    phones = [d for d in devices[key] if d.get('isAvailable', True) and d.get('name', '').startswith('iPhone')]
    if needle:
        phones = [d for d in phones if needle.lower() in d['name'].lower()]
    if not phones:
        continue
    best = max(phones, key=lambda d: score(d['name']))
    label = '%d.%d' % ver[:2] + ('.%d' % ver[2] if ver[2] else '')
    print('%s\t%s\tiOS %s' % (best['udid'], best['name'], label))
    sys.exit(0)
sys.stderr.write('uygun simulator bulunamadi (istenen ana surum: %s, ad: %s)\n' % (want or 'en yeni', needle or 'farketmez'))
sys.exit(1)
