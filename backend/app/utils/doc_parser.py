import io
import logging
from typing import Optional

logger = logging.getLogger(__name__)


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text from PDF using PyMuPDF (no OCR required)."""
    try:
        import fitz  # PyMuPDF
        doc = fitz.open(stream=file_bytes, filetype="pdf")
        text_parts = []
        for page in doc:
            text_parts.append(page.get_text())
        doc.close()
        return "\n".join(text_parts).strip()
    except Exception as e:
        logger.error(f"PDF extraction error: {e}")
        return ""


def extract_text_from_email(file_bytes: bytes) -> str:
    """Extract body text from .eml email files."""
    try:
        import email
        msg = email.message_from_bytes(file_bytes)
        parts = []

        # Add headers
        parts.append(f"From: {msg.get('From', '')}")
        parts.append(f"To: {msg.get('To', '')}")
        parts.append(f"Subject: {msg.get('Subject', '')}")
        parts.append(f"Date: {msg.get('Date', '')}")
        parts.append("")

        # Extract body
        if msg.is_multipart():
            for part in msg.walk():
                content_type = part.get_content_type()
                if content_type == "text/plain":
                    payload = part.get_payload(decode=True)
                    if payload:
                        parts.append(payload.decode("utf-8", errors="ignore"))
                elif content_type == "text/html":
                    # Skip HTML parts if plain text available
                    pass
        else:
            payload = msg.get_payload(decode=True)
            if payload:
                parts.append(payload.decode("utf-8", errors="ignore"))

        return "\n".join(parts).strip()
    except Exception as e:
        logger.error(f"Email extraction error: {e}")
        return ""


def extract_text(file_bytes: bytes, filename: str) -> str:
    """
    Route to the appropriate extractor based on file extension.
    Supports: .pdf, .txt, .eml, .docx (basic)
    """
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else "txt"

    if ext == "pdf":
        return extract_text_from_pdf(file_bytes)
    elif ext in ("eml", "msg"):
        return extract_text_from_email(file_bytes)
    elif ext == "docx":
        return extract_text_from_docx(file_bytes)
    else:
        # Plain text / unknown — decode as UTF-8
        try:
            return file_bytes.decode("utf-8", errors="ignore").strip()
        except Exception:
            return ""


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract text from .docx files."""
    try:
        from docx import Document
        doc = Document(io.BytesIO(file_bytes))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        return "\n".join(paragraphs)
    except ImportError:
        # python-docx not installed — fall back to raw byte decode
        return file_bytes.decode("utf-8", errors="ignore").strip()
    except Exception as e:
        logger.error(f"DOCX extraction error: {e}")
        return ""
