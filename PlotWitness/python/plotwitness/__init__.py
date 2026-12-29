"""Paired model evaluation, entirely local unless your callback uses a network."""

from .core import (
    Case,
    Input,
    Policy,
    Report,
    Row,
    Run,
    compare,
    compare_files,
    evaluate,
)

from .history import History
from .adapters import HuggingFace, Ollama

__all__ = [
    "History",
    "HuggingFace",
    "Ollama",
    "Case",
    "Input",
    "Policy",
    "Report",
    "Row",
    "Run",
    "compare",
    "compare_files",
    "evaluate",
]
__version__ = "1.0.0"
