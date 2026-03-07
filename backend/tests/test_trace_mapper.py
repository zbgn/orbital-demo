from app.agent.trace_mapper import (
    extract_thinking_segments,
    extract_visualize_artifact,
    to_thinking_deltas,
)


def test_extract_thinking_segments() -> None:
    text = "<thinking>step 1</thinking>Answer.<thinking>step 2</thinking>"
    thinking, clean_text = extract_thinking_segments(text)

    assert thinking == ["step 1", "step 2"]
    assert clean_text == "Answer."


def test_extract_visualize_artifact_figure() -> None:
    tool_output = """Figure created: Revenue by Segment
Saved to: output/revenue_by_segment.html
Saved JSON to: output/revenue_by_segment.json
Type: Figure
Traces: 1"""

    artifact = extract_visualize_artifact(tool_output)

    assert artifact is not None
    assert artifact.kind == "plot"
    assert artifact.mime_type == "text/html"
    assert artifact.title == "Revenue by Segment"
    assert artifact.relative_output_path == "output/revenue_by_segment.html"
    assert artifact.relative_plotly_json_path == "output/revenue_by_segment.json"


def test_extract_visualize_artifact_table() -> None:
    tool_output = """Table created: Top Customers
Saved to: output/top_customers.csv
Shape: 10 rows x 3 columns"""

    artifact = extract_visualize_artifact(tool_output)

    assert artifact is not None
    assert artifact.kind == "table"
    assert artifact.mime_type == "text/csv"
    assert artifact.title == "Top Customers"
    assert artifact.relative_output_path == "output/top_customers.csv"


def test_to_thinking_deltas_splits_long_segments() -> None:
    thinking_parts = [
        "This is a long thought that should be split into smaller chunks for smoother updates in the UI.",
    ]

    deltas = to_thinking_deltas(thinking_parts, max_chunk_chars=24)

    assert len(deltas) > 1
    assert all(len(delta) <= 24 for delta in deltas)
    assert "".join(deltas).strip() == thinking_parts[0]
