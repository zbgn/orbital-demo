import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass(slots=True)
class VisualizeArtifactHint:
    kind: str
    title: str
    mime_type: str
    relative_output_path: str
    relative_plotly_json_path: str | None = None


_THINKING_RE = re.compile(r"<thinking>(.*?)</thinking>", re.DOTALL)
_SAVED_RE = re.compile(r"Saved to:\s*(?P<path>.+)", re.IGNORECASE)
_SAVED_JSON_RE = re.compile(r"Saved JSON to:\s*(?P<path>.+)", re.IGNORECASE)
_FIGURE_RE = re.compile(r"Figure created:\s*(?P<title>.+)", re.IGNORECASE)
_TABLE_RE = re.compile(r"Table created:\s*(?P<title>.+)", re.IGNORECASE)


def extract_thinking_segments(text: str) -> tuple[list[str], str]:
    thinking_parts = [part.strip() for part in _THINKING_RE.findall(text) if part.strip()]
    clean_text = _THINKING_RE.sub("", text).strip()
    return thinking_parts, clean_text


def to_thinking_deltas(thinking_parts: list[str], *, max_chunk_chars: int = 120) -> list[str]:
    """Convert coarse thinking segments into smaller chunks for smoother UI updates."""
    chunks: list[str] = []

    for segment in thinking_parts:
        parts = _chunk_segment(segment, max_chunk_chars=max_chunk_chars)
        chunks.extend(parts)

    return chunks


def _chunk_segment(segment: str, *, max_chunk_chars: int) -> list[str]:
    tokens = re.findall(r"\S+\s*", segment)
    if not tokens:
        return []

    out: list[str] = []
    current = ""

    for token in tokens:
        if len(token) > max_chunk_chars:
            if current:
                out.append(current)
                current = ""
            out.extend(
                [token[i : i + max_chunk_chars] for i in range(0, len(token), max_chunk_chars)]
            )
            continue

        if current and len(current) + len(token) > max_chunk_chars:
            out.append(current)
            current = token
        else:
            current += token

    if current:
        out.append(current)

    return out


def normalize_tool_args(args: Any) -> dict[str, Any]:
    if isinstance(args, dict):
        return args
    if isinstance(args, str):
        try:
            parsed = json.loads(args)
        except json.JSONDecodeError:
            return {"raw": args}
        if isinstance(parsed, dict):
            return parsed
        return {"raw": parsed}
    return {"raw": str(args)}


def extract_visualize_artifact(tool_output: str) -> VisualizeArtifactHint | None:
    saved_match = _SAVED_RE.search(tool_output)
    if not saved_match:
        return None

    path = saved_match.group("path").strip()
    normalized = Path(path).as_posix()
    if normalized.startswith("./"):
        normalized = normalized[2:]

    json_path: str | None = None
    json_match = _SAVED_JSON_RE.search(tool_output)
    if json_match:
        json_path = Path(json_match.group("path").strip()).as_posix()
        if json_path.startswith("./"):
            json_path = json_path[2:]

    figure_match = _FIGURE_RE.search(tool_output)
    if figure_match:
        return VisualizeArtifactHint(
            kind="plot",
            title=figure_match.group("title").strip(),
            mime_type="text/html",
            relative_output_path=normalized,
            relative_plotly_json_path=json_path,
        )

    table_match = _TABLE_RE.search(tool_output)
    if table_match:
        return VisualizeArtifactHint(
            kind="table",
            title=table_match.group("title").strip(),
            mime_type="text/csv",
            relative_output_path=normalized,
        )

    return None
