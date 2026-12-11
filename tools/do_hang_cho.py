#!/usr/bin/env python3
"""AC-500 (FR-270): đo hàng chờ kết nối. Server stdlib handler rỗng, request_queue_size 5 và 128, đồng thời 20 và 40, 5 vòng; in ca chậm nhất mỗi vòng."""
import socket
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class H(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"ok")

    def log_message(self, *a):
        pass


def do(q: int, n: int, vong: int = 5) -> list[float]:
    class S(ThreadingHTTPServer):
        request_queue_size = q
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    srv = S(("127.0.0.1", port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    out = []
    for _ in range(vong):
        bar = threading.Barrier(n)
        ms = []

        def goi():
            bar.wait()
            t = time.perf_counter()
            urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=10).read()
            ms.append((time.perf_counter() - t) * 1000)
        ths = [threading.Thread(target=goi) for _ in range(n)]
        [t.start() for t in ths]
        [t.join() for t in ths]
        out.append(max(ms))
    srv.shutdown()
    srv.server_close()
    return out


if __name__ == "__main__":
    for q in (5, 128):
        for n in (20, 40):
            print(f"hàng chờ {q:>3}, {n} đồng thời: " + ", ".join(f"{x:.0f}" for x in do(q, n)) + " ms (chậm nhất mỗi vòng)")
