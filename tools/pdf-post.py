#!/usr/bin/env python3
"""Post-process the Chrome-printed PDF for the casing handling course book.

Subcommands:
  names <pdf>
      Print a JSON map of named destinations: {"anchor": page_number (1-based)}.
  finalize <raw.pdf> <out.pdf> --print-html <print.html> --names <names.json>
      Stamp page numbers in the footer (all pages except the cover), add PDF
      bookmarks/outline and metadata (read from the #pdf-outline JSON block in
      print.html), then save the final PDF.

Requires PyMuPDF (`pip install pymupdf`). Invoked by tools/make-pdf.mjs.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

try:
    import pymupdf as fitz  # PyMuPDF >= 1.24
except ImportError:  # pragma: no cover
    try:
        import fitz  # older PyMuPDF
    except ImportError:
        fitz = None


def require_fitz():
    if fitz is None:
        print("PyMuPDF is required: pip install pymupdf", file=sys.stderr)
        sys.exit(2)


def resolve_names(doc) -> dict:
    out = {}
    try:
        names = doc.resolve_names() or {}
    except Exception:
        names = {}
    for name, dest in names.items():
        page = None
        if isinstance(dest, dict):
            page = dest.get("page")
        elif isinstance(dest, (list, tuple)) and dest:
            page = dest[0]
        if isinstance(page, int) and page >= 0:
            out[str(name)] = page + 1
    return out


def cmd_names(args):
    require_fitz()
    doc = fitz.open(args.pdf)
    # ASCII-escaped JSON so Windows consoles with legacy code pages stay safe.
    print(json.dumps(resolve_names(doc), ensure_ascii=True))
    doc.close()


def extract_outline(html_path: Path):
    html = html_path.read_text(encoding="utf-8")
    m = re.search(r'<script[^>]*id="pdf-outline"[^>]*>(.*?)</script>', html, re.S)
    if not m:
        return {}, []
    data = json.loads(m.group(1))
    return data.get("meta", {}), data.get("outline", [])


def stamp_footer(doc):
    total = doc.page_count
    fontsize = 8.5
    color = (0.36, 0.46, 0.51)
    for i in range(1, total):  # skip the cover page
        page = doc[i]
        text = f"{i + 1} / {total}"
        text_w = fitz.get_text_length(text, fontname="helv", fontsize=fontsize)
        x = (page.rect.width - text_w) / 2
        y = page.rect.height - 30  # ~10.6 mm from the bottom edge
        page.insert_text((x, y), text, fontname="helv", fontsize=fontsize, color=color)


def cmd_finalize(args):
    require_fitz()
    doc = fitz.open(args.raw)
    names = json.loads(Path(args.names).read_text(encoding="utf-8"))
    meta, outline = extract_outline(Path(args.print_html))

    toc = []
    last_page = 0
    for item in outline:
        level = int(item.get("level", 1))
        title = str(item.get("title", "")).strip()
        page = item.get("page")
        if page is None and item.get("anchor"):
            page = names.get(item["anchor"])
        if not title or not isinstance(page, int) or page < 1 or page > doc.page_count:
            continue
        if page < last_page:
            continue
        toc.append([max(1, min(level, 6)), title, page])
        last_page = page
    if toc:
        doc.set_toc(toc)

    old = doc.metadata or {}
    doc.set_metadata(
        {
            "title": meta.get("title") or old.get("title", ""),
            "author": meta.get("author") or old.get("author", ""),
            "subject": meta.get("subject") or old.get("subject", ""),
            "keywords": meta.get("keywords") or old.get("keywords", ""),
            "creator": meta.get("creator") or old.get("creator", ""),
            "producer": old.get("producer", ""),
            "creationDate": old.get("creationDate", ""),
            "modDate": old.get("modDate", ""),
        }
    )

    stamp_footer(doc)

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(out), garbage=3, deflate=True)
    summary = {"pages": doc.page_count, "bookmarks": len(toc), "bytes": out.stat().st_size}
    doc.close()
    print(json.dumps(summary))


def main():
    parser = argparse.ArgumentParser(description="Post-process the course book PDF.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_names = sub.add_parser("names", help="Print named destinations as JSON (anchor -> page).")
    p_names.add_argument("pdf")
    p_names.set_defaults(func=cmd_names)

    p_fin = sub.add_parser("finalize", help="Add footers, outline and metadata to the raw PDF.")
    p_fin.add_argument("raw")
    p_fin.add_argument("out")
    p_fin.add_argument("--print-html", required=True)
    p_fin.add_argument("--names", required=True)
    p_fin.set_defaults(func=cmd_finalize)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
