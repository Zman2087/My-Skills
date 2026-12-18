"""
Validation modules for Word document processing.
"""

# My-Skills patch: documents being validated are untrusted, so no lxml parse in this package resolves
# external entities or fetches anything (guards against XXE on lxml < 5).
import lxml.etree as _etree

_etree.set_default_parser(_etree.XMLParser(resolve_entities=False, no_network=True))

from .base import BaseSchemaValidator
from .docx import DOCXSchemaValidator
from .pptx import PPTXSchemaValidator
from .redlining import RedliningValidator

__all__ = [
    "BaseSchemaValidator",
    "DOCXSchemaValidator",
    "PPTXSchemaValidator",
    "RedliningValidator",
]
