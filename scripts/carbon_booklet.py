"""Regenerate a flipbook: python3 scripts/carbon_booklet.py [biology-technology-stack]

Requires PyMuPDF. Outlined glyphs keep the PDF's embedded fonts and positioning
at any zoom. The original text and link annotations remain accessible in HTML.
"""

from argparse import ArgumentParser
from hashlib import sha256
from html import escape
from pathlib import Path

import pymupdf


ROOT = Path(__file__).resolve().parents[1]
# Preserve existing links into the report, in the order of the PDF bookmarks.
REPORTS = {
    "carbon-removal-frontiers": ("Carbon-Removal-Frontiers-Expanded-2026.pdf", (
        "cover", "contents", "methodology", "photosynthesis", "soil-carbon",
        "air-capture", "electric-capture", "light-driven-capture", "materials-discovery",
        "ocean-uptake", "building-materials", "mineral-storage",
    )),
    "biology-technology-stack": ("Biology-Technology-Stack.pdf", (
        "cover", "technology-stack", "read", "predict", "design", "edit", "build", "test",
    )),
}


def annotation(page, link, ids):
    rect = link["from"]
    width, height = page.rect.width, page.rect.height
    style = (
        f"left:{rect.x0 / width:.5%};top:{rect.y0 / height:.5%};"
        f"width:{rect.width / width:.5%};height:{rect.height / height:.5%}"
    )
    label = escape(" ".join(page.get_textbox(rect).split()))
    if link["kind"] == pymupdf.LINK_GOTO:
        target = f'href="#{ids[link["page"]]}"'
    elif link["kind"] == pymupdf.LINK_NAMED and str(link.get("page")).isdigit():
        # ReportLab's Fit destinations use one-based page numbers.
        number = int(link["page"])
        if not 1 <= number <= len(ids):
            raise ValueError(f"Unknown page: {link}")
        target = f'href="#{ids[number - 1]}"'
        if page.number == 0:
            label = "Open the Technology Stack"
    elif link["kind"] == pymupdf.LINK_URI and link["uri"].startswith("https://"):
        target = f'href="{escape(link["uri"])}" target="_blank" rel="noopener"'
    else:
        raise ValueError(f"Unexpected annotation: {link}")
    return f'<a {target} aria-label="{label}" style="{style}"></a>'


def render(page, title, assets, ids):
    svg = page.get_svg_image(text_as_path=True).encode()
    name = f"page-{page.number + 1:02}.svg"
    (assets / "pages" / name).write_bytes(svg)
    url = f"../assets/{assets.name}/pages/{name}?v={sha256(svg).hexdigest()[:10]}"
    text = escape(" ".join(page.get_text().split()), quote=False)
    links = sorted(page.get_links(), key=lambda a: (a["from"].y0, a["from"].x0))
    return "\n".join([
        f'          <div class="leaf" id="{ids[page.number]}" data-title="{escape(title)}">',
        f'            <img src="{url}" width="612" height="792" alt="" draggable="false">',
        f'            <span class="sr-only">{text}</span>',
        *(f"            {annotation(page, link, ids)}" for link in links),
        "          </div>",
    ])


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("report", nargs="?", choices=REPORTS, default="carbon-removal-frontiers")
    report = parser.parse_args().report
    filename, ids = REPORTS[report]
    assets = ROOT / "assets" / report
    html = ROOT / "portfolio" / f"{report}.html"
    with pymupdf.open(assets / filename) as pdf:
        bookmarks = pdf.get_toc()
        if len(pdf) != len(ids) or [t[2] for t in bookmarks] != list(range(1, len(pdf) + 1)):
            raise ValueError("Update page anchors to match the PDF bookmarks")
        (assets / "pages").mkdir(exist_ok=True)
        pages = "\n".join(render(p, bookmarks[p.number][1], assets, ids) for p in pdf)
    start, end = "          <!-- PDF pages -->", "          <!-- End PDF pages -->"
    before, remainder = html.read_text().split(start)
    _, after = remainder.split(end)
    html.write_text(f"{before}{start}\n{pages}\n{end}{after}")


if __name__ == "__main__":
    main()
