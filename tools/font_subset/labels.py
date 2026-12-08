"""Collect authored Cocos Label strings and text candidates from game scripts."""

import json
import subprocess
from pathlib import Path
from typing import Callable


def _records(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from _records(child)
    elif isinstance(value, list):
        for child in value:
            yield from _records(child)


def _collect_scene(path: Path, add_text: Callable[[str], None], stats: dict) -> None:
    try:
        scene = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise ValueError(f"Cannot read Cocos asset {path}: {exc}") from exc

    for record in _records(scene):
        # Custom subclasses (BaseLabel, CountdownLabel and BaseRichText) use script
        # UUIDs as their type names, but serialize the inherited font properties.
        kind = record.get("__type__")
        if kind in ("cc.Label", "cc.RichText", "cc.EditBox") or "_fontSize" in record:
            for field in ("_string", "string", "_N$string", "_placeholder", "placeholder"):
                text = record.get(field)
                if isinstance(text, str):
                    add_text(text)
                    stats["component_fields"] += 1

        # Overrides on instances of nested prefabs have their own records.
        field_path = record.get("propertyPath")
        if isinstance(field_path, list) and field_path and field_path[-1] in (
            "_string", "string", "_N$string", "_placeholder", "placeholder",
        ):
            text = record.get("value")
            if isinstance(text, str):
                add_text(text)
                stats["text_overrides"] += 1


def _collect_scripts(paths: list[Path], add_text: Callable[[str], None]) -> int:
    if not paths:
        return 0
    parser = Path(__file__).with_name("script_text.cjs")
    try:
        result = subprocess.run(
            ["node", str(parser)],
            input=json.dumps([str(path.resolve()) for path in paths]),
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=False,
        )
    except FileNotFoundError as exc:
        raise RuntimeError("Reading game scripts requires Node.js on PATH.") from exc
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or "Failed to parse game scripts.")
    candidates = json.loads(result.stdout)
    for text in candidates:
        add_text(text)
    return len(candidates)


def collect_label_text(assets_dir: Path, add_text: Callable[[str], None]) -> dict:
    """Pass each authored text to add_text; API responses and player input are external."""
    if not assets_dir.is_dir():
        raise ValueError(f"Cocos assets directory does not exist: {assets_dir}")
    stats = {"scenes": 0, "prefabs": 0, "component_fields": 0, "text_overrides": 0}
    scripts = []
    for path in sorted(assets_dir.rglob("*")):
        ext = path.suffix.lower()
        if ext in (".scene", ".prefab") and path.is_file():
            _collect_scene(path, add_text, stats)
            stats["scenes" if ext == ".scene" else "prefabs"] += 1
        elif ext in (".ts", ".js", ".tsx", ".jsx") and not path.name.endswith(".d.ts") and path.is_file():
            scripts.append(path)
    stats["scripts"] = len(scripts)
    stats["distinct_script_literals"] = _collect_scripts(scripts, add_text)
    return stats
