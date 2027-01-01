# Render Mermaid diagrams embedded in the architecture documents.
#
# Usage:  python3 -I scripts/render_diagrams.py
# Output: Documentation/diagrams/<document>_<n>.png  (one per ```mermaid block)
# Requires: mmdc (Mermaid CLI 12.x) on PATH; styling in scripts/mermaid-config.json.
# The Markdown files remain the single source of truth; PNGs are for viewers without Mermaid support.

import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "Documentation")
OUT = os.path.join(DOCS, "diagrams")
PATTERN = re.compile(r"```mermaid\n(.*?)```", re.S)


def main():
    os.makedirs(OUT, exist_ok=True)
    rendered = 0
    failed = []
    for name in sorted(os.listdir(DOCS)):
        if not name.endswith(".md"):
            continue
        with open(os.path.join(DOCS, name), encoding="utf-8") as handle:
            text = handle.read()
        for index, match in enumerate(PATTERN.finditer(text), start=1):
            base = f"{os.path.splitext(name)[0]}_{index:02d}"
            mmd = os.path.join(OUT, base + ".mmd")
            png = os.path.join(OUT, base + ".png")
            with open(mmd, "w", encoding="utf-8") as handle:
                handle.write(match.group(1))
            config = os.path.join(ROOT, "scripts", "mermaid-config.json")
            result = subprocess.run(
                ["mmdc", "-i", mmd, "-o", png, "-b", "white", "--size", "1800", "-s", "2", "-c", config, "--quiet"],
                capture_output=True,
                text=True,
            )
            if result.returncode == 0 and os.path.exists(png):
                rendered += 1
                print("ok   ", base)
            else:
                failed.append((base, result.stderr.strip()[:300]))
                print("FAIL ", base, result.stderr.strip()[:300])
    print(f"\nrendered {rendered} diagram(s); {len(failed)} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
