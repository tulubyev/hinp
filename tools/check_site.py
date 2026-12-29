"""Offline checks for hinp.org. Run with Python 3."""
import re
import shutil
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "public_html"


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.ids = set()
        self.urls = []
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            name = attrs["id"]
            if name in self.ids:
                raise ValueError(f"{self.path} contains a duplicate id: {name}")
            self.ids.add(name)
        for key in ("href", "src"):
            if key in attrs:
                self.urls.append(attrs[key])
        for key in ("aria-controls", "for"):
            if key in attrs:
                self.urls.extend("#" + item for item in attrs[key].split())


def check_link(source, url, pages, root):
    parts = urlsplit(url)
    if parts.scheme in ("https", "http"):
        return
    if parts.scheme or parts.netloc:
        raise ValueError(f"Unexpected URL in {source}: {url}")
    target = (source.parent / unquote(parts.path)).resolve() if parts.path else source
    target.relative_to(root)
    if target.is_dir():
        target = target / "index.html"
    if not target.is_file() or not target.stat().st_size:
        raise FileNotFoundError(f"{source} links to missing or empty file {url}")
    if target.suffix == ".html" and parts.fragment:
        if unquote(parts.fragment) not in pages[target].ids:
            raise ValueError(f"Unknown fragment in {source}: {url}")


def main():
    pages = {file: Page(file) for file in WEB.rglob("*.html")}
    expected = {WEB / "index.html": "demo protocol origin docs pilot"}
    if set(pages) != {WEB / "index.html", WEB / "ru/index.html"}:
        raise ValueError("Expected the two published pages")
    expected.update({p.parent / "ru/index.html": ids for p, ids in expected.items()})
    for file, anchors in expected.items():
        lang = "ru" if file.parent.name == "ru" else "en"
        source = file.read_text(encoding="utf-8")
        if f'<html lang="{lang}">' not in source:
            raise ValueError(f"{file} has the wrong language")
        if lang == "en" and re.search("[А-Яа-яЁё]", re.sub('(?:title|aria-label)="Русский"', '', source)):
            raise ValueError(f"{file} contains untranslated text")
        folder = "ru/" if lang == "ru" else ""
        switch = "../" if folder else "ru/"
        if f'<link rel="canonical" href="https://hinp.org/{folder}">' not in source:
            raise ValueError(f"Incorrect canonical URL in {file}")
        partner = "https://htf.network/" + folder
        if partner not in pages[file].urls:
            raise ValueError(f"Missing partner link in {file}")
        for link in pages[file].urls:
            url = urlsplit(link)
            if url.hostname == "htf.network":
                if link.split("#")[0] != partner or (url.fragment and url.fragment not in "centres manifest rules appeal join history".split()):
                    raise ValueError(f"Incorrect partner link in {file}: {link}")
        if switch not in pages[file].urls:
            raise ValueError(f"{file} has no language switch")
        missing = set(anchors.split()) - pages[file].ids
        if missing:
            raise ValueError(f"{file} missing sections: {missing}")
    for path, page in pages.items():
        for url in page.urls:
            check_link(path, url, pages, WEB)
        root = path.parent.parent if path.parent.name == "ru" else path.parent
        js = (root / "app.js").read_text(encoding="utf-8")
        for name in re.findall(r"(?:byId|bindGroup|display|checked)\('([^']+)'", js):
            check_link(path, "#" + name, pages, WEB)
    for css in WEB.rglob("*.css"):
        for url in re.findall(r"url\(([^)]+)\)", css.read_text(encoding="utf-8")):
            check_link(css, url.strip("\"' "), pages, WEB)
    readme = ROOT / "README.md"
    for url in re.findall(r"\]\(([^)]+)\)", readme.read_text(encoding="utf-8")):
        check_link(readme, url, pages, ROOT)
    for folder in (WEB, ROOT / "docs"):
        for pdf in folder.rglob("*.pdf"):
            data = pdf.read_bytes()
            if not data.startswith(b"%PDF-") or b"%%EOF" not in data[-1024:]:
                raise ValueError(f"Incomplete PDF: {pdf}")
        for doc in folder.rglob("*.docx"):
            with ZipFile(doc) as archive:
                if archive.testzip() or "word/document.xml" not in archive.namelist():
                    raise ValueError(f"Invalid DOCX: {doc}")
    print(f"OK: {len(pages)} pages, local links, navigation, fonts and documents")
    if shutil.which("node"):
        for file in WEB.rglob("*.js"):
            subprocess.run(["node", "--check", str(file)], check=True)
        print("OK: JavaScript syntax")
    else:
        print("Skipped JavaScript syntax check (Node.js unavailable)")


if __name__ == "__main__":
    main()
