"""Read the localization sheets using the layout of sharedata's Excel exporter."""

from collections.abc import Callable
from pathlib import Path

from openpyxl import load_workbook


LANG_TABLES = {"GameLangData", "CommonLangData"}


def _read_sheet(path, sheet, add_text):
    # A4 is the logical table name, independent of the workbook and tab names.
    schema = list(sheet.iter_rows(min_row=4, max_row=7, values_only=True))
    if not schema or not schema[0] or schema[0][0] not in LANG_TABLES:
        return None

    location = f"{path} / {sheet.title}"
    if len(schema) < 2:
        raise ValueError(f"{location} 缺少第 5 行字段类型。")
    fields = {}
    for index, name in enumerate(schema[0][1:], start=1):
        if not name:
            continue
        if index >= len(schema[1]) or not schema[1][index]:
            raise ValueError(f"{location} 的 {name} 字段缺少第 5 行类型声明。")
        kind = str(schema[1][index]).strip().rstrip("?")
        if kind in {"string", "string[]", "string_list", "lang"}:
            fields[index] = str(name)
    if not fields:
        raise ValueError(f"{location} 缺少原文或译文的文本列。")

    has_target_row = len(schema) == 4 and schema[3] and schema[3][0] == "导出端"
    first_row = 8 if has_target_row else 7
    counts = {field: 0 for field in fields.values()}
    row_count = 0
    cached_book = None
    try:
        for row in sheet.iter_rows(min_row=first_row, max_col=max(fields) + 1):
            has_text = False
            for index, field in fields.items():
                cell = row[index]
                if cell.data_type == "f":
                    # Read Excel's saved result, including string results of formulas.
                    if cached_book is None:
                        cached_book = load_workbook(path, data_only=True, keep_links=False)
                    cell = cached_book[sheet.title][cell.coordinate]
                    if cell.value is None:
                        raise ValueError(f"{location}!{cell.coordinate} 公式缺少缓存结果，请用 Excel 重新计算并保存。")
                if cell.data_type == "e":
                    raise ValueError(f"{location}!{cell.coordinate} 包含 Excel 错误 {cell.value}。")
                if cell.value is not None and str(cell.value) != "":
                    add_text(str(cell.value))
                    counts[field] += 1
                    has_text = True
            if has_text:
                row_count += 1
    finally:
        if cached_book is not None:
            cached_book.close()

    return {
        "sheet": sheet.title,
        "table": schema[0][0],
        "rows": row_count,
        "columns": counts,
        "texts": sum(counts.values()),
    }


def collect_translation_text(excel_dir: Path, add_text: Callable[[str], None]) -> dict:
    """Forward raw strings and translations from every matching sheet to add_text."""
    if not excel_dir.is_dir():
        raise ValueError(f"Excel 目录不存在：{excel_dir}")

    files = []
    sheets = []
    for path in sorted(excel_dir.rglob("*.xlsx")):
        if path.name.startswith("~$"):
            continue
        relative_path = path.relative_to(excel_dir).as_posix()
        try:
            book = load_workbook(path, read_only=True, keep_links=False)
            try:
                for sheet in book.worksheets:
                    if sheet.title.startswith("#"):
                        continue
                    sheet.reset_dimensions()  # Some generated workbooks report a stale used range.
                    result = _read_sheet(path, sheet, add_text)
                    if result is not None:
                        sheets.append({"file": relative_path, **result})
                        if relative_path not in files:
                            files.append(relative_path)
            finally:
                book.close()
        except Exception as exc:
            raise ValueError(f"读取工作簿 {path} 失败：{exc}") from exc

    if not sheets:
        raise ValueError(f"{excel_dir} 中未找到 GameLangData 或 CommonLangData 翻译表（A4）。")
    texts = sum(item["texts"] for item in sheets)
    if not texts:
        raise ValueError(f"{excel_dir} 中的翻译表没有可用文本。")
    return {"files": files, "sheets": sheets, "rows": sum(item["rows"] for item in sheets), "texts": texts}
