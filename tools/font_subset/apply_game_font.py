"""Apply the generated game's TTF to Cocos text in scenes and prefabs."""

import argparse
import codecs
import json
import re
import sys
import uuid
from collections import defaultdict
from pathlib import Path


ASSETS = Path(__file__).resolve().parents[2] / "assets"
FONT_PATH = Path("remote/Res/font/songti-game.ttf")
DECODER = json.JSONDecoder()
SPACE = re.compile(r"[ \t\r\n]*")
FONT_FIELDS = {"_font", "font", "_userDefinedFont"}
SYSTEM_FIELDS = {"_isSystemFontUsed", "useSystemFont"}


def text_kind(row):
    kind = row.get("__type__")
    if kind == "cc.RichText":
        return "rich"
    if kind == "cc.Label":
        return "label"
    # User components derived from Label/RichText have a script UUID as type.
    if (kind and {"_string", "_fontSize", "_lineHeight"} <= row.keys()
            and row.keys() & {"_font", "_fontFamily", "_isSystemFontUsed"}):
        return "rich" if "_userDefinedFont" in row or "_imageAtlas" in row else "label"
    return None


def linked(rows, ref):
    index = ref.get("__id__") if isinstance(ref, dict) else None
    return rows[index] if type(index) is int and 0 <= index < len(rows) else {}


def component_index(rows):
    """Cocos targets an instance override by source-prefab component fileId."""
    components, nested, override_sources = {}, {}, {}
    for row in rows:
        info = linked(rows, row.get("__prefab") or row.get("_prefab"))
        if info.get("fileId"):
            components[info["fileId"]] = bool(text_kind(row))
        if row.get("__type__") != "cc.PrefabInfo":
            continue
        instance = linked(rows, row.get("instance"))
        source = (row.get("asset") or {}).get("__uuid__")
        if source and instance.get("fileId"):
            nested[instance["fileId"]] = source
            for ref in instance.get("propertyOverrides", []):
                override_sources[ref["__id__"]] = source
    return components, nested, override_sources


def override_is_text(rows, index, source, prefab_indexes, by_file_id):
    row = rows[index]
    target = linked(rows, row.get("targetInfo")) or row.get("targetInfo") or {}
    ids = target.get("localID") or []
    if ids:
        for part in ids[:-1]:
            if source not in prefab_indexes:
                break
            source = prefab_indexes[source][1].get(part)
        if source in prefab_indexes and ids[-1] in prefab_indexes[source][0]:
            return prefab_indexes[source][0][ids[-1]]
        # Also handle locally mounted components and old prefab layouts.
        matches = by_file_id.get(ids[-1], set())
        if len(matches) == 1:
            return next(iter(matches))
    raise ValueError(f"无法识别第 {index} 条字体覆盖的目标组件（localID={ids}）")


def members(text, pos, named):
    """Locate JSON member values without reformatting other serialized fields."""
    pos = SPACE.match(text, pos + 1).end()
    while text[pos] not in "]}":
        key_start = pos
        if named:
            key, pos = DECODER.raw_decode(text, pos)
            pos = SPACE.match(text, SPACE.match(text, pos).end() + 1).end()
        else:
            key = None
        _, end = DECODER.raw_decode(text, pos)
        yield key, key_start, pos, end
        pos = SPACE.match(text, end).end()
        if text[pos] == ",":
            pos = SPACE.match(text, pos + 1).end()


def rewrite(raw, rows, updates):
    """Patch only changed JSON values; keep original BOM, EOL and number spelling."""
    source = raw.decode("utf-8-sig")
    edits = []
    for i, (_, _, start, _) in enumerate(members(source, SPACE.match(source).end(), False)):
        if i not in updates:
            continue
        fields = list(members(source, start, True))
        first_key = fields[0][1]
        padding = source[start + 1:first_key]
        indent = re.split(r"\r?\n", padding)[-1]
        # A scene record's fields are indented twice (array item + its members).
        unit = indent[:max(1, len(indent) // 2)] or "  "
        nl = "\r\n" if "\r\n" in padding else "\n"

        def encode(value):
            if isinstance(value, dict) and "\n" in padding:
                return json.dumps(value, ensure_ascii=False, indent=unit).replace("\n", nl + indent)
            return json.dumps(value, ensure_ascii=False, separators=(",", ":"))

        changes = updates[i]
        for key, _, value_start, end in fields:
            if key in changes:
                edits.append((value_start, end, encode(changes[key])))
        extra = [key for key in changes if key not in rows[i]]
        if extra:
            addition = "".join("," + padding + json.dumps(key) + ": " + encode(changes[key]) for key in extra)
            edits.append((fields[-1][3], fields[-1][3], addition))
        rows[i].update(changes)
    parts = []
    cursor = 0
    for start, end, replacement in edits:
        parts.extend((source[cursor:start], replacement))
        cursor = end
    parts.append(source[cursor:])
    rewritten = "".join(parts)
    if json.loads(rewritten) != rows:
        raise ValueError("修改后 JSON 的校验失败")
    return (codecs.BOM_UTF8 if raw.startswith(codecs.BOM_UTF8) else b"") + rewritten.encode("utf-8")


def plan_game_font(assets_dir: Path) -> tuple[dict, dict]:
    assets_dir = assets_dir.resolve()
    meta_path = assets_dir / (str(FONT_PATH) + ".meta")
    meta = json.loads(meta_path.read_bytes())
    if meta.get("importer") != "ttf-font":
        raise ValueError(f"字体的 Cocos 导入设置不正确：{meta_path}")
    ref = {"__uuid__": str(uuid.UUID(meta["uuid"])), "__expectedType__": "cc.TTFFont"}
    documents, prefab_indexes = {}, {}
    by_file_id = defaultdict(set)
    stats = dict(files_scanned=0, files_changed=0, components=0, changed_components=0,
                 overrides=0, changed_overrides=0)
    paths = sorted(p for p in assets_dir.rglob("*") if p.suffix.lower() in {".prefab", ".scene"} and p.is_file())
    if not paths:
        raise ValueError(f"未找到 Cocos 场景或预制体：{assets_dir}")
    for path in paths:
        try:
            raw = path.read_bytes()
            rows = json.loads(raw)
            if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
                raise ValueError("需要 Cocos Creator 场景或预制体的序列化对象列表")
            components, nested, sources = component_index(rows)
            documents[path] = raw, rows, sources
            for file_id, is_text in components.items():
                by_file_id[file_id].add(is_text)
            prefab_meta = path.with_suffix(path.suffix + ".meta")
            if path.suffix.lower() == ".prefab" and prefab_meta.exists():
                prefab_indexes[json.loads(prefab_meta.read_bytes())["uuid"]] = components, nested
        except (ValueError, KeyError, TypeError, AttributeError) as exc:
            raise ValueError(f"{path}：{exc}") from exc

    files = {}
    stats["files_scanned"] = len(documents)
    for path, (raw, rows, sources) in documents.items():
        updates = {}
        for i, row in enumerate(rows):
            kind = text_kind(row)
            if kind:
                group = "components"
                desired = {"_font": ref, "_isSystemFontUsed": False}
                if kind == "rich":
                    desired["_userDefinedFont"] = ref
            else:
                prop = row.get("propertyPath")
                if not (str(row.get("__type__", "")).endswith("PropertyOverrideInfo") and
                        isinstance(prop, list) and len(prop) == 1 and prop[0] in FONT_FIELDS | SYSTEM_FIELDS):
                    continue
                try:
                    if not override_is_text(rows, i, sources.get(i), prefab_indexes, by_file_id):
                        continue
                except ValueError as exc:
                    raise ValueError(f"{path}：{exc}") from exc
                group = "overrides"
                desired = {"value": False if prop[0] in SYSTEM_FIELDS else ref}
            stats[group] += 1
            changes = {key: value for key, value in desired.items() if row.get(key) != value}
            if changes:
                stats["changed_" + group] += 1
                updates[i] = changes
        if updates:
            files[path] = raw, rewrite(raw, rows, updates)
    stats["files_changed"] = len(files)
    return stats, files


def apply_game_font(assets_dir: Path, *, changed_paths: list[Path] | None = None) -> dict:
    from font_files import commit_files, font_lock

    project = assets_dir.resolve().parent
    with font_lock(project):
        if not (assets_dir / FONT_PATH).is_file():
            raise FileNotFoundError(f"请先生成 {assets_dir / FONT_PATH}")
        stats, changes = plan_game_font(assets_dir)
        committed = commit_files(changes, project=project)
        if changed_paths is not None:
            changed_paths.extend(committed)
        return stats


if __name__ == "__main__":
    from font_files import print_result
    parser = argparse.ArgumentParser(description="将场景和预制体的文字统一为当前游戏字体。")
    parser.add_argument("--editor-json", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    try:
        changed = []
        stats = apply_game_font(ASSETS, changed_paths=changed)
        summary = (f"已检查 {stats['files_scanned']} 个资源、{stats['components']} 个文字组件，"
                   f"更新 {stats['files_changed']} 个资源和 {stats['changed_overrides']} 处实例覆盖。")
        print_result(summary, changed, ASSETS, args.editor_json)
    except (ValueError, OSError, RuntimeError, KeyError) as exc:
        sys.exit(f"统一游戏字体失败：{exc}")
