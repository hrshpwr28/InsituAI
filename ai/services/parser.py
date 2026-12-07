import logging
from pathlib import Path
from typing import List, Dict, Any
from pypdf import PdfReader
import docx

logger = logging.getLogger("insitu-ai.parser")

# Global singleton OCR engine instance, lazily loaded
_ocr_engine = None


def get_ocr_engine():
    global _ocr_engine
    if _ocr_engine is None:
        try:
            from rapidocr_onnxruntime import RapidOCR
            _ocr_engine = RapidOCR()
            logger.info("Initialized native offline RapidOCR engine successfully")
        except Exception as e:
            logger.warning(f"Failed to initialize RapidOCR engine: {e}")
            _ocr_engine = False
    return _ocr_engine if _ocr_engine is not False else None


def _perform_ocr_on_image(image_input) -> str:
    """Runs local-first RapidOCR on raw bytes or file path."""
    engine = get_ocr_engine()
    if not engine:
        logger.warning("OCR engine unavailable; skipping OCR fallback.")
        return ""
    try:
        result, _ = engine(image_input)
        if result:
            # result structure: list of [[box_coords], text, score]
            lines = [line[1] for line in result if line and len(line) > 1 and line[1].strip()]
            return "\n".join(lines).strip()
    except Exception as e:
        logger.error(f"Error during native OCR processing: {e}")
    return ""


def parse_pdf(file_path: Path) -> List[Dict[str, Any]]:
    """
    Parses a PDF file.
    Uses digital text layer extraction first (0ms latency penalty).
    If a page contains less than 30 characters (typical of scanned/image-only PDFs),
    it automatically falls back to rendering page bitmaps in-memory via PyMuPDF
    and running the 100% native offline RapidOCR engine.
    """
    reader = PdfReader(str(file_path))
    pages = []
    
    # Check if any page might require OCR
    scanned_pages = []
    for page_idx, page in enumerate(reader.pages):
        text = (page.extract_text() or "").strip()
        pages.append({"text": text, "page": page_idx + 1})
        if len(text) < 30:
            scanned_pages.append(page_idx)

    # Selective OCR Fallback: Only render bitmaps if scanned pages exist
    if scanned_pages:
        logger.info(f"Detected {len(scanned_pages)} potentially scanned page(s) in {file_path.name}. Executing native OCR fallback...")
        try:
            import pymupdf  # PyMuPDF
            doc = pymupdf.open(str(file_path))
            for page_idx in scanned_pages:
                if page_idx < len(doc):
                    page = doc[page_idx]
                    # Render page to in-memory pixmap bitmap at 200 DPI for high recognition accuracy
                    pix = page.get_pixmap(dpi=200)
                    img_bytes = pix.tobytes("png")
                    ocr_text = _perform_ocr_on_image(img_bytes)
                    if ocr_text:
                        # Append or replace text
                        existing_text = pages[page_idx]["text"]
                        combined_text = f"{existing_text}\n{ocr_text}".strip() if existing_text else ocr_text
                        pages[page_idx]["text"] = combined_text
                        logger.info(f"Page {page_idx + 1}: OCR extracted {len(ocr_text)} characters")
            doc.close()
        except Exception as e:
            logger.error(f"PyMuPDF rendering error during OCR fallback: {e}")

    return pages


def parse_docx(file_path: Path) -> List[Dict[str, Any]]:
    doc = docx.Document(str(file_path))
    text = "\n".join([p.text for p in doc.paragraphs])
    return [{"text": text.strip(), "page": 1}]


def parse_txt(file_path: Path) -> List[Dict[str, Any]]:
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        text = f.read()
    return [{"text": text.strip(), "page": 1}]


def parse_image(file_path: Path) -> List[Dict[str, Any]]:
    """
    Parses scanned image files (.png, .jpg, .jpeg, .tiff, .bmp, .webp)
    directly through the native offline OCR engine.
    """
    logger.info(f"Parsing image document via native OCR: {file_path.name}")
    ocr_text = _perform_ocr_on_image(str(file_path))
    return [{"text": ocr_text.strip(), "page": 1}]


def parse_document(file_path: Path) -> List[Dict[str, Any]]:
    ext = file_path.suffix.lower()
    if ext == ".pdf":
        return parse_pdf(file_path)
    elif ext == ".docx":
        return parse_docx(file_path)
    elif ext in [".txt", ".md", ".markdown"]:
        return parse_txt(file_path)
    elif ext in [".png", ".jpg", ".jpeg", ".tiff", ".tif", ".bmp", ".webp"]:
        return parse_image(file_path)
    else:
        raise ValueError(f"Unsupported file extension: {ext}")
