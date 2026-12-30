"""Safe written-script extraction from TXT, PDF (PyMuPDF), and DOCX (python-docx)."""

from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Tuple

import fitz  # PyMuPDF
from docx import Document
from docx.opc.exceptions import PackageNotFoundError

from app.core.exceptions import FileExtractionError

ALLOWED_EXTENSIONS = {".txt", ".pdf", ".docx"}


def sanitize_filename(filename: str) -> str:
    """Strip directory paths and unsafe characters from uploaded filenames."""
    base = Path(filename or "script.txt").name
    cleaned = re.sub(r"[^A-Za-z0-9._ -]", "_", base).strip()
    return cleaned or "script.txt"


def extract_script_text(
    filename: str,
    content: bytes,
    max_bytes: int,
    max_chars: int,
) -> Tuple[str, str]:
    """Validate and extract plain written text from TXT, PDF, or DOCX bytes."""
    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise FileExtractionError(
            f"Unsupported file type '{ext or 'unknown'}'. Please upload a .txt, .pdf, or .docx file.",
            status_code=415,
        )

    if not content:
        raise FileExtractionError("The uploaded file is empty.", status_code=400)

    if len(content) > max_bytes:
        mb_limit = max_bytes / (1024 * 1024)
        raise FileExtractionError(
            f"File exceeds the maximum allowed size of {mb_limit:.0f} MB.",
            status_code=413,
        )

    if ext == ".txt":
        text = _extract_txt(content)
    elif ext == ".pdf":
        text = _extract_pdf(content)
    else:
        text = _extract_docx(content)

    # Normalize line endings and collapse excessive blank lines.
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"\n{3,}", "\n\n", text).strip()

    if not text:
        raise FileExtractionError(
            "No readable text was found in the uploaded file. Please ensure it contains written script text (scanned image PDFs are not supported).",
            status_code=400,
        )

    if len(text) > max_chars:
        raise FileExtractionError(
            f"Extracted script has {len(text):,} characters, which exceeds the {max_chars:,}-character limit. Please trim the script and try again.",
            status_code=413,
        )

    return text, safe_name


def _extract_txt(content: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return content.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise FileExtractionError(
        "Unable to decode the TXT file. Please save it using UTF-8 encoding.",
        status_code=400,
    )


def _extract_pdf(content: bytes) -> str:
    if not content.startswith(b"%PDF"):
        raise FileExtractionError(
            "The uploaded file does not appear to be a valid PDF document.",
            status_code=400,
        )
    try:
        with fitz.open(stream=content, filetype="pdf") as doc:
            if doc.is_encrypted:
                raise FileExtractionError(
                    "This PDF is password-protected. Please remove the password and re-upload.",
                    status_code=400,
                )
            pages = [page.get_text("text") for page in doc]
            return "\n\n".join(p.strip() for p in pages if p and p.strip())
    except FileExtractionError:
        raise
    except Exception as exc:
        raise FileExtractionError(
            f"Could not read the PDF file (it may be corrupted): {exc}",
            status_code=400,
        ) from exc


def _extract_docx(content: bytes) -> str:
    # DOCX files are ZIP archives starting with PK.
    if not content.startswith(b"PK"):
        raise FileExtractionError(
            "The uploaded file does not appear to be a valid DOCX document.",
            status_code=400,
        )
    try:
        doc = Document(io.BytesIO(content))
        parts = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    parts.append(row_text)
        return "\n\n".join(parts)
    except (PackageNotFoundError, KeyError, ValueError) as exc:
        raise FileExtractionError(
            f"Could not read the DOCX file (it may be corrupted): {exc}",
            status_code=400,
        ) from exc
    except Exception as exc:
        raise FileExtractionError(
            f"Unexpected error reading the DOCX file: {exc}",
            status_code=400,
        ) from exc
