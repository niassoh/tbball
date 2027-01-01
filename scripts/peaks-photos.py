"""Which players in Ben's historical LIFT file NBA.com has a photo of:
python3 scripts/peaks-photos.py <the csv>   (needs nba_api)
writes scripts/peaks-photos.json, {the file's pid: NBA id}, for peaks-data.mjs.
NBA.com answers with one gray silhouette for everyone else, told apart by its ETag."""
import csv
import json
import sys
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from nba_api.stats.static import players

FLOOR = 300  # minutes: the page's lower floor (the playoffs')

with open(sys.argv[1], encoding='utf-8-sig') as f:
    rows = [r for r in csv.DictReader(f) if r['length'] == '1yr' and float(r['minutes'] or 0) >= FLOOR]
names = {r['pid']: r['player'] for r in rows}

# Some have a Basketball Reference id instead (b_chambwi01): theirs by name, where only one has it.
listed = players.get_players()
times = Counter(p['full_name'] for p in listed)
by_name = {p['full_name']: str(p['id']) for p in listed if times[p['full_name']] == 1}
in_file = Counter(names.values())
nba = {i: i if i.isdigit() else by_name.get(n) for i, n in names.items() if i.isdigit() or in_file[n] == 1}


def etag(player):
    url = f'https://cdn.nba.com/headshots/nba/latest/260x190/{player}.png'
    req = urllib.request.Request(url, method='HEAD', headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            return res.headers['ETag']
    except urllib.error.HTTPError:
        return None


blank = etag('1')
todo = [(i, n) for i, n in nba.items() if n]
with ThreadPoolExecutor(12) as pool:
    tags = list(pool.map(lambda t: etag(t[1]), todo))
found = {i: int(n) for (i, n), tag in zip(todo, tags) if tag and tag != blank}
with open('scripts/peaks-photos.json', 'w') as f:
    json.dump(found, f, indent=0, sort_keys=True)
print(len(names), 'players,', len(found), 'with a photo')
