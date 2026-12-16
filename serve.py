"""Local server for the 3D home planner: plain static files, never cached by the browser.
Sends the same security headers as the live site (read from _headers), and warns if the
import map in index.html no longer matches the script hash in the Content-Security-Policy."""
import base64, hashlib, http.server, os, re, socketserver, sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
ROOT = os.path.dirname(os.path.abspath(__file__))


def site_headers():
    """The headers listed under /* in _headers."""
    out, on = [], False
    try:
        with open(os.path.join(ROOT, "_headers"), encoding="utf-8") as f:
            for line in f:
                if not line.strip() or line.lstrip().startswith("#"):
                    continue
                if not line[0].isspace():
                    on = line.strip() == "/*"
                elif on and ":" in line:
                    k, v = line.strip().split(":", 1)
                    out.append((k.strip(), v.strip()))
    except OSError:
        pass
    return out


def check_importmap_hash(headers):
    with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as f:
        m = re.search(r'<script type="importmap">(.*?)</script>', f.read(), re.S)
    if not m:
        return
    want = base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode()
    csp = dict(headers).get("Content-Security-Policy", "")
    if csp and f"'sha256-{want}'" not in csp:
        print(f"WARNING: the import map changed. Put 'sha256-{want}' in _headers or the page won't load.")


HEADERS = site_headers()
check_importmap_hash(HEADERS)


class NoCache(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        for k, v in HEADERS:
            self.send_header(k, v)
        super().end_headers()


socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("127.0.0.1", PORT), NoCache) as httpd:
    print(f"Serving on http://localhost:{PORT}")
    httpd.serve_forever()
