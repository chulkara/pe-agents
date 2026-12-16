"""Reads one PDF on the research computer with Docling (MIT licence, runs entirely on this computer).

Usage: python docling_read.py <file.pdf>
Prints one JSON object: {"engine": "docling", "ocr": "...", "pages": [{"page": 1, "text": "..."}]}.
Text recognition for scanned pages uses Apple's own (ocrmac) on a Mac, otherwise Docling's default.
Nothing leaves this computer: Docling's layout models are downloaded once at install, then used offline.
"""
import json
import sys


def main(path):
    from docling.datamodel.base_models import InputFormat
    from docling.datamodel.pipeline_options import PdfPipelineOptions
    from docling.document_converter import DocumentConverter, PdfFormatOption

    opts = PdfPipelineOptions()
    opts.do_ocr = True
    opts.do_table_structure = True
    engine = "default"
    if sys.platform == "darwin":
        try:
            from docling.datamodel.pipeline_options import OcrMacOptions
            import ocrmac  # noqa: F401  (Apple's text recognition)
            opts.ocr_options = OcrMacOptions()
            engine = "ocrmac"
        except Exception:
            pass

    converter = DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=opts)})
    doc = converter.convert(path).document

    # Text and tables in reading order, grouped by the page each came from. Tables keep their rows on one line each,
    # so a tax form's "line number | label | amount" stays together.
    pages = {}
    for item, _level in doc.iterate_items():
        prov = getattr(item, "prov", None)
        if not prov:
            continue
        page = int(prov[0].page_no)
        text = ""
        if hasattr(item, "export_to_markdown") and item.__class__.__name__ == "TableItem":
            try:
                text = item.export_to_markdown(doc=doc)
            except TypeError:
                text = item.export_to_markdown()
        else:
            text = getattr(item, "text", "") or ""
        text = text.strip()
        if text:
            pages.setdefault(page, []).append(text)

    count = len(getattr(doc, "pages", {}) or {}) or (max(pages) if pages else 0)
    out = [{"page": n, "text": "\n".join(pages.get(n, []))} for n in range(1, count + 1)]
    json.dump({"engine": "docling", "ocr": engine, "pages": out}, sys.stdout)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python docling_read.py <file.pdf>", file=sys.stderr)
        sys.exit(2)
    main(sys.argv[1])
