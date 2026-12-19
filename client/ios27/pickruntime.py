# Kurulu simulator calisma zamanlari arasindan istenen iOS surumunu ve ona uygun bir iPhone turunu secer.
# Girdi: `xcrun simctl list runtimes -j` (stdin). Kullanim: pickruntime.py <surum, or. 26.5 ya da 26>
# Cikti: "<calisma zamani kimligi>\t<cihaz turu kimligi>\t<cihaz adi>\t<surum>"
import json
import re
import sys

want = sys.argv[1]
runtimes = [r for r in json.load(sys.stdin)['runtimes']
            if r.get('isAvailable', True) and (r.get('platform') == 'iOS' or 'SimRuntime.iOS-' in r.get('identifier', ''))]
match = [r for r in runtimes if r.get('version', '') == want or r.get('version', '').startswith(want + '.')]
if not match:
    sys.stderr.write('iOS %s calisma zamani kurulu degil; kurulu olanlar: %s\n' % (want, ', '.join(r.get('version', '?') for r in runtimes)))
    sys.exit(1)
rt = sorted(match, key=lambda r: [int(x) for x in re.findall(r'\d+', r.get('version', '0'))], reverse=True)[0]


def score(name):
    m = re.match(r'^iPhone (\d+)( Pro)?$', name)
    if m:
        return (2, int(m.group(1)), 1 if m.group(2) else 0)
    m = re.match(r'^iPhone (\d+)', name)
    return (1, int(m.group(1)), 0) if m else (0, 0, 0)


types = [t for t in rt.get('supportedDeviceTypes', []) if t.get('name', '').startswith('iPhone')]
if not types:
    sys.stderr.write('iOS %s icin iPhone turu bulunamadi\n' % want)
    sys.exit(1)
best = max(types, key=lambda t: score(t['name']))
print('%s\t%s\t%s\t%s' % (rt['identifier'], best['identifier'], best['name'], rt.get('version', want)))
