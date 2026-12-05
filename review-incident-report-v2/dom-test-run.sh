python3 dom-test-mk.py index.html "$@"; google-chrome --headless=new --no-sandbox --disable-gpu --virtual-time-budget=3000 --dump-dom file:///tmp/run.html 2>/dev/null | python3 -c "
import sys,re,html
d=sys.stdin.read(); m=re.search(r'<pre id=\"result\">(.*?)</pre>',d,re.S); print(html.unescape(m.group(1)) if m else 'NO RESULT')"
