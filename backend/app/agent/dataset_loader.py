import re
from pathlib import Path

import pandas as pd


def load_datasets(data_dir: Path) -> tuple[dict[str, pd.DataFrame], str]:
    if not data_dir.exists():
        data_dir.mkdir(parents=True, exist_ok=True)
        return {}, "No datasets available."

    datasets: dict[str, pd.DataFrame] = {}
    info_lines: list[str] = []

    for csv_file in sorted(data_dir.glob("*.csv")):
        dataset_name = re.sub(r"[^a-zA-Z0-9_]", "_", csv_file.stem).strip("_").lower()
        frame = pd.read_csv(csv_file)
        datasets[dataset_name] = frame

        columns = ", ".join(frame.columns.tolist())
        info_lines.append(
            f"- **{dataset_name}** ({frame.shape[0]} rows, {frame.shape[1]} columns)\n"
            f"  Columns: {columns}"
        )

    if not info_lines:
        return {}, "No datasets available. Add CSV files to the data/ directory."

    return datasets, "\n".join(info_lines)
