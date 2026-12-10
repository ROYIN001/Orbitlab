"""Point 8: the terms under which material of CCSDS publications may be reused, fetched from ccsds.org (the site that
public.ccsds.org redirects to), and where the standard itself was fetched from. Nothing of the standard is kept here."""
import hashlib, html, re, subprocess, sys


def get(url):
    r = subprocess.run(['curl', '-sS', '-L', '-m', '90', '-w', '\n%{http_code} %{url_effective}', url], capture_output=True)
    body, _, tail = r.stdout.rpartition(b'\n')
    return body, tail.decode(errors='replace'), r.stderr.decode(errors='replace').strip()


for url in ('https://public.ccsds.org/Pubs/502x0b3e1.pdf', 'https://ccsds.org/Pubs/502x0b2s.pdf', 'https://public.ccsds.org/Pubs/502x0b2c1e2.pdf'):
    body, tail, err = get(url)
    print(f'{url}\n   -> {tail}; {len(body)} bytes; SHA-256 {hashlib.sha256(body).hexdigest()}; starts {body[:8]!r}' + (f'; curl: {err}' if err else ''))
for url in ('https://ccsds.org/about/faqs/', 'https://ccsds.org/publications/'):
    body, tail, err = get(url)
    t = re.sub(r'(?s)<(script|style)[^>]*>.*?</\1>', ' ', body.decode('utf-8', errors='replace'))
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)))
    hits = sorted(set(m.group(0).strip() for m in re.finditer(r'Reproduction Permission Statement for Publications.{0,330}?secretariat@mailman\.ccsds\.org ?\.', t)))
    print(f'{url}\n   -> {tail}; {len(body)} bytes' + (f'; curl: {err}' if err else ''))
    for h in hits: print('   QUOTE:', h)
    foot = re.search(r'Copyright © \d{4} [^.]{0,80}All rights reserved\.', t)
    print('   page footer:', foot.group(0) if foot else 'not found')
    print('   other mentions of copyright/licence/permission on the page:', len(re.findall(r'(?i)copyright|licen[cs]e|permission', t)) - 2 * len(re.findall(r'Reproduction Permission Statement', t)))
