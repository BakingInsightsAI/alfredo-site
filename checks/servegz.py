"""A preview server that behaves like the real host: HTTP/1.1 with keep
alive, and gzip on the text types. Without this the local measurement
charges the page four or five times what a reader actually downloads for
every stylesheet and script, which makes a first paint comparison
meaningless."""
import gzip
import http.server
import io
import os
import socketserver
import sys

ROOT = sys.argv[1]
PORT = int(sys.argv[2])
ZIP = (".css", ".js", ".html", ".txt", ".xml", ".svg", ".json")


class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass

    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            for index in ("index.html",):
                if os.path.exists(os.path.join(path, index)):
                    path = os.path.join(path, index)
                    break
        if not os.path.isfile(path):
            return super().send_head()
        accepts = "gzip" in self.headers.get("Accept-Encoding", "")
        body = open(path, "rb").read()
        ctype = self.guess_type(path)
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        if accepts and path.endswith(ZIP):
            body = gzip.compress(body, 6)
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        return io.BytesIO(body)


socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), H) as s:
    s.serve_forever()
