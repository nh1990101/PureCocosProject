"""Build the game font, optionally replacing its master and applying it to all text."""

import argparse
import hashlib
import json
import sys
import tempfile
import unicodedata
from pathlib import Path

from fontTools.ttLib import TTFont

from apply_game_font import plan_game_font
from font_files import commit_files, contents, font_lock, print_result
from font_output import MissingGlyphsError, render_font
from labels import collect_label_text
from translations import collect_translation_text


TOOL = Path(__file__).resolve().parent
PROJECT = TOOL.parent.parent
FONT_DIR = PROJECT / "assets/remote/Res/font"
SOURCES = TOOL / "source"
DEFAULT_SOURCE = SOURCES / "SourceHanSerifSC-VF.ttf"
SELECTION = SOURCES / "active.json"
OUTPUT = FONT_DIR / "songti-game.ttf"
REPORT_DIR = PROJECT / "local/font-subset"


def json_bytes(data) -> bytes:
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def current_master(selection: bytes | None) -> Path:
    if selection is None:
        return DEFAULT_SOURCE
    info = json.loads(selection)
    if not isinstance(info, dict) or not isinstance(info.get("file"), str):
        raise ValueError(f"母版配置缺少 file 字段：{SELECTION}")
    path = (SOURCES / info["file"]).resolve()
    if not path.is_relative_to(SOURCES) or not path.is_file():
        raise ValueError(f"找不到有效的母版：{path}。可通过替换工具重新选择。")
    return path


def describe(cp: int) -> str:
    return f"U+{cp:04X} {chr(cp)} ({unicodedata.name(chr(cp), 'unnamed')})"


def main() -> None:
    parser = argparse.ArgumentParser(description="收集游戏文案，根据当前或选定的母版生成游戏字体。")
    parser.add_argument("--editor-json", action="store_true", help=argparse.SUPPRESS)
    parser.add_argument("--replace-source", type=Path, metavar="FONT", help="选择 TTF/OTF 母版并统一场景和预制体字体")
    parser.add_argument("--excel-dir", type=Path, default=PROJECT.parent / "Config/sharedata/excel",
                        help="翻译表所在目录（默认使用项目旁边的 Config/sharedata/excel）")
    parser.add_argument("--extra-text", type=Path, action="append", default=[],
                        help="补充运行时文案的 UTF-8 文本文件，可重复传入")
    coverage = parser.add_mutually_exclusive_group()
    coverage.add_argument("--strict", action="store_true", help="源字体缺字时中止，保留上次结果")
    coverage.add_argument("--allow-missing", action="store_true", help="替换母版时接受缺字，完整清单写入报告")
    args = parser.parse_args()
    if args.allow_missing and not args.replace_source:
        parser.error("--allow-missing 仅用于 --replace-source")
    with font_lock(PROJECT):
        build(args)


def build(args) -> None:
    replacing = args.replace_source is not None
    selection = contents(SELECTION)
    source = args.replace_source.resolve() if replacing else current_master(selection)
    if not source.is_file() or source.suffix.lower() not in {".ttf", ".otf"}:
        raise ValueError(f"请选择存在的 .ttf 或 .otf 字体文件：{source}")
    if OUTPUT.exists() and source.samefile(OUTPUT):
        raise ValueError("所选文件是游戏已裁剪的输出字体，请选择完整母版。")

    texts: set[str] = set()
    labels = collect_label_text(PROJECT / "assets", texts.add)
    translations = collect_translation_text(args.excel_dir.resolve(), texts.add)
    for path in args.extra_text:
        texts.update(path.read_text(encoding="utf-8-sig").splitlines())
    texts.discard("")
    if not texts:
        raise ValueError("未收集到游戏文本")
    # Keep printable ASCII for numbers, format parameters, names and punctuation.
    characters = set(range(0x20, 0x7F))
    for text in texts:
        characters.update(ord(ch) for ch in text if unicodedata.category(ch) not in {"Cc", "Cs"})

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=REPORT_DIR) as directory:
        staging = Path(directory)
        temporary_font = staging / OUTPUT.name
        master = source
        render_source = source
        changes = {}
        scene_stats = None
        if replacing:
            source_bytes = source.read_bytes()
            render_source = staging / ("input" + source.suffix.lower())
            render_source.write_bytes(source_bytes)
            if not source.is_relative_to(SOURCES):
                digest = hashlib.sha256(source_bytes).hexdigest()[:16]
                master = SOURCES / "selected" / digest / source.name
                prior = contents(master)
                if prior is not None and prior != source_bytes:
                    raise ValueError(f"已保存的母版与所选文件不同：{master}")
                changes[master] = (prior, source_bytes)
            changes[SELECTION] = (selection, json_bytes({"file": master.relative_to(SOURCES).as_posix()}))
        output_before = contents(OUTPUT)
        strict = args.strict or (replacing and not args.allow_missing)
        missing = render_font(render_source, temporary_font, characters, strict=strict)
        with TTFont(temporary_font) as generated:
            weight = generated["OS/2"].usWeightClass
        if replacing:
            scene_stats, scene_changes = plan_game_font(PROJECT / "assets")
            changes.update(scene_changes)
        changes[OUTPUT] = (output_before, temporary_font.read_bytes())
        report = {
            "labels": labels, "translations": translations,
            "extra_text_files": [str(p) for p in args.extra_text],
            "unique_texts": len(texts), "requested_characters": len(characters),
            "covered_characters": len(characters) - len(missing),
            "missing_characters": [describe(cp) for cp in missing],
            "source": master.relative_to(PROJECT).as_posix(),
            "weight": weight, "font_bytes": temporary_font.stat().st_size,
        }
        for name, data in (("texts.json", sorted(texts)), ("report.json", report)):
            path = REPORT_DIR / name
            changes[path] = (contents(path), json_bytes(data))
        committed = commit_files(changes, project=PROJECT)
    lines = []
    if scene_stats is not None:
        lines.append(f"已选择母版 {master.name}，统一检查 {scene_stats['files_scanned']} 个场景和预制体，更新 {scene_stats['files_changed']} 个。")
    lines.append(f"已生成 {OUTPUT}（{OUTPUT.stat().st_size:,} 字节，字重 {weight}）")
    lines.append(f"去重文本 {len(texts):,} 条，覆盖 {report['covered_characters']:,}/{len(characters):,} 个字符。")
    if missing:
        lines.append(f"源字体缺少 {len(missing)} 个字符，详见 report.json。")
    lines.append(f"文本清单和检查报告：{REPORT_DIR}")
    print_result("\n".join(lines), committed, PROJECT / "assets", args.editor_json)


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="backslashreplace")
    sys.stderr.reconfigure(errors="backslashreplace")
    try:
        main()
    except MissingGlyphsError as exc:
        print(exc, file=sys.stderr)
        sys.exit(3)
    except (ValueError, OSError, RuntimeError) as exc:
        sys.exit(f"字体生成失败：{exc}")
