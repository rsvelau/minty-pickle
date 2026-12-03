# Package a build for publishing as a claude.ai artifact: the page (head + body, no <html> skeleton) and its assets.
#
#   npx vite build && python3 tools/mksite.py dev <out dir>              (the dev edition, from dist/)
#   npm run -s build:player && python3 tools/mksite.py player <out dir>  (the player edition, from dist-player/)
#
# Writes <out dir>/index.html and <out dir>/assets/, and prints the asset names (the JS name changes every build).
import re, os, shutil, sys
edition, out = sys.argv[1], sys.argv[2]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dist = os.path.join(root, 'dist-player' if edition == 'player' else 'dist')
shutil.rmtree(os.path.join(out, 'assets'), ignore_errors=True)
shutil.copytree(os.path.join(dist, 'assets'), os.path.join(out, 'assets'))
h = open(os.path.join(dist, 'index.html')).read()
head = re.search(r'<head>(.*?)</head>', h, re.S).group(1)
body = re.search(r'<body>(.*?)</body>', h, re.S).group(1)
head = re.sub(r'\s*<meta charset[^>]*>|\s*<meta name="viewport"[^>]*>', '', head)
if edition == 'player': head = head.replace('<title>Board Grid Planner', '<title>Midnight Shift')
open(os.path.join(out, 'index.html'), 'w').write(head.strip() + '\n' + body.strip() + '\n')
print(sorted(os.listdir(os.path.join(out, 'assets'))))
