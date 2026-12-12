"""Lists user-facing string literals in the Swift sources, converting SwiftUI
interpolations to String Catalog format specifiers. Used by build_catalog.py."""
import re, pathlib, json, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CALLS = r'(?:Text|Button|Label|Toggle|Stepper|Section|navigationTitle|DatePicker|Picker|LocalizedStringKey|String\(localized:|Link|TextField|ContentUnavailableView|confirmationDialog|alert|configurationDisplayName|description|PremiumLockedCard\(title:|message:|title:|unit:|label:|ChoiceRow\(title:|question|stat\(value:[^,]*, label:)'
LIT = re.compile(CALLS + r'\s*\(?\s*"((?:[^"\\]|\\.|\\\((?:[^()]|\([^()]*\))*\))*)"')
CORE = re.compile(r'(?:case \.\w+:|summary:|title:|"\s*,\s*paragraphs:|^\s*)\s*"([A-Z][^"\\]*(?:\\.[^"\\]*)*)"', re.M)
# Core holds the model's user-facing copy (plan, stage, phase and suggestion text);
# every capitalised literal there is UI text.
CORE_ALL = re.compile(r'"([A-Z][^"\\]*(?:\\.[^"\\]*)*)"')

INT_HINTS = ('count', 'streak', 'percent', 'value', 'Int(', 'hiddenCount', 'stats.', 'cycleDay', 'Length')

def spec(expr):
    e = expr.strip()
    if any(h in e for h in INT_HINTS) and 'formatted' not in e and 'Label' not in e and 'planName' not in e:
        return '%lld'
    return '%@'

def to_key(lit):
    out, i = '', 0
    while i < len(lit):
        if lit.startswith('\\(', i):
            depth, j = 1, i + 2
            while depth:
                depth += {'(': 1, ')': -1}.get(lit[j], 0); j += 1
            out += spec(lit[i + 2:j - 1]); i = j
        elif lit.startswith('\\"', i):
            out += '"'; i += 2
        else:
            out += lit[i]; i += 1
    return out

def collect():
    keys = set()
    for path in list((ROOT / 'Bloomfast').rglob('*.swift')) + list((ROOT / 'BloomfastWidgets').rglob('*.swift')):
        src = path.read_text()
        for m in LIT.finditer(src):
            keys.add(to_key(m.group(1)))
        if '/Core/' in str(path):
            for m in CORE_ALL.finditer(src):
                keys.add(to_key(m.group(1)))
        if '/Core/' in str(path) or 'Learn' in path.name or 'Onboarding' in path.name:
            for m in CORE.finditer(src):
                keys.add(to_key(m.group(1)))
    return sorted(k for k in keys if re.search(r'[A-Za-z]{2}', k) and not k.startswith(('app.', 'group.', 'http', 'mailto', 'bloomfast')))

if __name__ == '__main__':
    keys = collect()
    json.dump(keys, sys.stdout, indent=1, ensure_ascii=False)
    print(f'\n{len(keys)} keys', file=sys.stderr)
