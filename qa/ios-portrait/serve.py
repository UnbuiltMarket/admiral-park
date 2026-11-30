"""Serve the isolated tour and single-range media requests on the host loopback."""

import functools
import json
import re
import shutil
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class TourHandler(SimpleHTTPRequestHandler):
    byte_range = None

    def do_POST(self):
        size = int(self.headers.get("Content-Length", "0"))
        if self.path != "/qa-telemetry" or not 0 < size <= 32768 or not telemetry:
            self.send_error(400)
            return
        try:
            record = json.loads(self.rfile.read(size))
        except ValueError:
            self.send_error(400)
            return
        with telemetry.open("a", encoding="utf-8") as output:
            output.write(json.dumps(record, ensure_ascii=False) + "\n")
        self.send_response(204)
        self.end_headers()

    def send_head(self):
        self.byte_range = None
        requested = self.headers.get("Range", "")
        path = Path(self.translate_path(self.path))
        match = re.fullmatch(r"bytes=(\d+)-(\d*)", requested)
        if not path.is_file() or not match:
            return super().send_head()
        size = path.stat().st_size
        start = int(match[1])
        stop = min(int(match[2]) if match[2] else size - 1, size - 1)
        if start > stop:
            self.send_error(416)
            return None
        self.byte_range = start, stop
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{stop}/{size}")
        self.send_header("Content-Length", str(stop - start + 1))
        self.end_headers()
        return path.open("rb")

    def copyfile(self, source, output):
        if not self.byte_range:
            shutil.copyfileobj(source, output)
            return
        start, stop = self.byte_range
        source.seek(start)
        remaining = stop - start + 1
        while remaining:
            chunk = source.read(min(remaining, 65536))
            if not chunk:
                break
            output.write(chunk)
            remaining -= len(chunk)


port = int(sys.argv[2]) if len(sys.argv) > 2 else 8765
telemetry = Path(sys.argv[3]) if len(sys.argv) > 3 else None
server = ThreadingHTTPServer(
    ("127.0.0.1", port), functools.partial(TourHandler, directory=sys.argv[1])
)
server.serve_forever()
