"""Build two bilingual hosting archives without changing the offline preview."""
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from zipfile import ZipFile, ZIP_DEFLATED

import check_site

ROOT = check_site.ROOT
WEB = check_site.WEB
SITES = {
    "hinp.org": (WEB, "federation/index.html", "htf.network"),
    "htf.network": (WEB / "federation", "../index.html", "hinp.org"),
}
COMMON = {"app.js", "style.css", "Inter-License.txt",
          "inter-700.woff", "inter-400.woff"}
EXTRA = {
    "hinp.org": {"HInP-White-Paper-RU-0.1.pdf", "HInP-White-Paper-EN-0.1.pdf"},
    "htf.network": {"HTF.png", "HTF-Manifest-RU.pdf", "HTF-Manifest-RU.docx",
                    "HTF-Charter-RU.pdf", "HTF-Charter-RU.docx",
                    "HTF-Charter-EN.docx", "HTF-Charter-EN.pdf",
                    "HTF-Manifest-EN.docx", "HTF-Manifest-EN.pdf"},
}


def build(domain, output):
    source, old_path, other = SITES[domain]
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for folder in ("", "en/"):
            page = folder + "index.html"
            html = (source / page).read_text(encoding="utf-8")
            target = old_path if not folder else (
                "../federation/en/index.html" if domain == "hinp.org" else "../../en/index.html")
            if f'href="{target}' not in html:
                raise ValueError(f"{domain}/{page} has no links to {other}")
            html = html.replace(f'href="{target}', f'href="https://{other}/{folder}')
            switch = "../index.html" if folder else "en/index.html"
            alternate = "../" if folder else "en/"
            html = html.replace(f'href="{switch}"', f'href="{alternate}"')
            meta = [
                f'<link rel="canonical" href="https://{domain}/{folder}">',
                f'<link rel="alternate" hreflang="ru" href="https://{domain}/">',
                f'<link rel="alternate" hreflang="en" href="https://{domain}/en/">',
                f'<link rel="alternate" hreflang="x-default" href="https://{domain}/">',
            ]
            html = html.replace("</head>", "\n    ".join(meta) + "\n  </head>")
            archive.writestr(page, html)
        for name in sorted(COMMON | EXTRA[domain]):
            archive.write(source / name, name)
        if domain == "hinp.org":
            for name in ("HInP.svg", "HInP.png"):
                archive.write(ROOT / "brand" / name, name)


def main():
    check_site.main()
    dest = ROOT / "dist"
    dest.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=dest) as tmp:
        base = Path(tmp)
        pages = {}
        for domain in SITES:
            path = base / (domain + ".zip")
            build(domain, path)
            with ZipFile(path) as archive:
                if archive.testzip() or any(
                    "/" in s and s != "en/index.html" for s in archive.namelist()
                ):
                    raise ValueError(f"Bad archive for {domain}")
                archive.extractall(base / domain)
            for folder in ("", "en"):
                page = base / domain / folder / "index.html"
                pages[page] = check_site.Page(page)
        for page, data in pages.items():
            domain = page.relative_to(base).parts[0]
            for link in data.urls:
                url = urlsplit(link)
                if url.hostname in SITES:
                    if url.scheme != "https" or url.path not in ("/", "/en/"):
                        raise ValueError(link)
                    check_site.check_link(base / url.hostname / url.path.strip("/") / "index.html",
                                          "#" + url.fragment, pages, base)
                else:
                    check_site.check_link(page, link, pages, base / domain)
        for domain in SITES:
            name = domain + ".zip"
            (base / name).replace(dest / name)
            print("OK:", dest / name)


if __name__ == "__main__":
    main()
