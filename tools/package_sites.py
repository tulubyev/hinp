"""Build two flat hosting archives without changing the offline preview."""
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
COMMON = {"index.html", "app.js", "style.css", "Inter-License.txt",
          "inter-700.woff", "inter-400.woff"}
EXTRA = {
    "hinp.org": {"HInP-White-Paper-RU-0.1.pdf"},
    "htf.network": {"HTF.png", "HTF-Manifest-RU.pdf", "HTF-Manifest-RU.docx",
                    "HTF-Charter-RU.pdf", "HTF-Charter-RU.docx"},
}


def build(domain, output):
    source, old_path, other = SITES[domain]
    html = (source / "index.html").read_text(encoding="utf-8")
    if old_path not in html:
        raise ValueError(f"{domain} has no links to {other}")
    html = html.replace(f'href="{old_path}', f'href="https://{other}/')
    html = html.replace("</head>", f'  <link rel="canonical" href="https://{domain}/">\n  </head>')
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        archive.writestr("index.html", html)
        for name in sorted((COMMON | EXTRA[domain]) - {"index.html"}):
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
                if archive.testzip() or any("/" in s for s in archive.namelist()):
                    raise ValueError(f"Bad archive for {domain}")
                archive.extractall(base / domain)
            page = base / domain / "index.html"
            pages[page] = check_site.Page(page)
        for page, data in pages.items():
            domain = page.parent.name
            for link in data.urls:
                url = urlsplit(link)
                if url.hostname in SITES:
                    if url.scheme != "https" or url.path != "/":
                        raise ValueError(link)
                    check_site.check_link(base / url.hostname / "index.html",
                                          "#" + url.fragment, pages, base)
                else:
                    check_site.check_link(page, link, pages, page.parent)
        for domain in SITES:
            name = domain + ".zip"
            (base / name).replace(dest / name)
            print("OK:", dest / name)


if __name__ == "__main__":
    main()
