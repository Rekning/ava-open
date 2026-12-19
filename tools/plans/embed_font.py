# embed_font.py <font.woff2> <svg>... : put the brand font inside each SVG so it renders the same anywhere
import base64, sys
b = base64.b64encode(open(sys.argv[1], 'rb').read()).decode()
st = '<style>@font-face{font-family:Nunito;src:url(data:font/woff2;base64,' + b + ') format("woff2");font-weight:200 1000}</style>'
for f in sys.argv[2:]:
    s = open(f).read()
    if '@font-face' in s: continue
    i = s.index('>') + 1
    open(f, 'w').write(s[:i] + st + s[i:])
