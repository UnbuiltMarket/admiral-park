"""Build the release UI on loopback for the Simulator. Only the fixture's QA code differs."""
import hashlib
import json
import os
import re
import secrets
import sys
from pathlib import Path
from urllib.request import Request, urlopen

SITE = "https://admiralpark.hu/"
PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
root = Path(sys.argv[1])
root.mkdir(parents=True, exist_ok=True)
with urlopen(Request(SITE, headers={"User-Agent": PHONE, "Cache-Control": "no-cache"}), timeout=45) as response:
    if response.geturl() != SITE:
        raise ValueError("Unexpected source for the release fixture")
    original = response.read()

markup = original.decode("utf-8")
if "data-admiral-homepage" not in markup or "Helyszín, kert és műszaki adatok" not in markup:
    raise ValueError("Missing published tour or article")
if "93vw" not in markup or "data-phone-tour-layout" not in markup:
    raise ValueError("Expected the published portrait article and tour sizing changes")
main = re.search(r'<script[^>]*data-framer-bundle="main"[^>]*src="([^"]+)"', markup)
if not main or not main[1].startswith("https://framerusercontent.com/sites/"):
    raise ValueError("Missing published website bundle")
scripts = list(re.finditer(r"<script(?:\s[^>]*)?>([\s\S]*?)</script>", markup))
gate, = [s for s in scripts if 'Symbol.for("admiralpark:guest-preview")' in s[1]]
configuration, = re.finditer(r'(?<=const digest = ")[a-f0-9]{64}(?=";)', gate[1])
# The application's normal verification still runs. A fresh key belongs only to this job.
key = secrets.token_urlsafe(16)
fixture_digest = hashlib.sha256(key.encode()).hexdigest()
begin = gate.start(1) + configuration.start()
finish = gate.start(1) + configuration.end()
modified = markup[:begin] + fixture_digest + markup[finish:]
assert len(modified) == len(markup)
(root / "index.html").write_text(modified, encoding="utf-8")
# Put fixture input outside the document root; the HTTP server exposes only the page.
key_path = root.parent / "ios-fixture-entry.txt"
key_path.write_text(key, encoding="utf-8")
os.chmod(key_path, 0o600)
meta = {"url":SITE, "sourceSha256":hashlib.sha256(original).hexdigest(), "mainBundle":main[1],
        "sourceBytes":len(original), "site":"loopback fixture of published HTML with a job-local test access code",
        "codeChange":"one fixture-only 64-character verifier configuration; all resources and other page markup unchanged"}
(root.parent / "release-layout-source.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
print("Prepared isolated root fixture from", main[1].rsplit("/",1)[-1], flush=True)
