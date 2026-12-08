"""Render the selected master as a Cocos-compatible static TrueType subset."""

import hashlib
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, TTLibError
from fontTools.varLib.instancer import instantiateVariableFont


# Detect the bundled master by content even if it is selected from another path.
BUNDLED_SHA256 = "04f163fb935acd9c0caa79e535a43d510a724d25e584d36212e494a9f9db64f4"


class MissingGlyphsError(ValueError):
    """The master covers part of the requested text; a partial build is possible."""

    def __init__(self, missing: list[int]):
        self.missing = missing
        preview = "、".join(f"{chr(cp)} (U+{cp:04X})" for cp in missing[:20])
        if len(missing) > 20:
            preview += "……"
        super().__init__(f"源字体缺少 {len(missing)} 个字符：{preview}")


def _convert_cff(font: TTFont) -> None:
    """Convert static cubic CFF outlines to quadratic TrueType, keeping glyph IDs."""
    source_glyphs = font.getGlyphSet()
    order = font.getGlyphOrder()
    outlines = {}
    for name in order:
        pen = TTGlyphPen(source_glyphs)
        source_glyphs[name].draw(Cu2QuPen(pen, font["head"].unitsPerEm / 1000, reverse_direction=True))
        outlines[name] = pen.glyph()

    builder = FontBuilder(font=font)
    builder.isTTF = True
    font.setGlyphOrder(order)
    for table in ("CFF ", "CFF2"):
        if table in font:
            del font[table]
    builder.setupGlyf(outlines)
    builder.setupMaxp()
    for name, glyph in outlines.items():
        if glyph.numberOfContours:
            font["hmtx"][name] = (font["hmtx"][name][0], glyph.xMin)
            if "VORG" in font and "vmtx" in font:
                font["vmtx"][name] = (font["vmtx"][name][0], font["VORG"][name] - glyph.yMax)
    if "VORG" in font:
        del font["VORG"]
    font["post"].formatType = 3.0
    font.sfntVersion = "\x00\x01\x00\x00"


def _rename(font: TTFont, digest: str) -> None:
    names = font["name"]
    version = names.getDebugName(5) or str(font["head"].fontRevision)
    if digest == BUNDLED_SHA256:
        family, style, postscript = "RPG Game Song", "Medium", "RPGGameSong-Medium"
        legacy_family, legacy_style = family + " Medium", "Regular"
        replacements = {13: Path(__file__).with_name("OFL.txt").read_text(encoding="utf-8").strip()}
    else:
        # A content-based family also distinguishes masters sharing a display name.
        family = "RPG Game UI " + digest[:12]
        weight = font["OS/2"].usWeightClass
        styles = {100: "Thin", 200: "ExtraLight", 300: "Light", 400: "Regular", 500: "Medium",
                  600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black"}
        style = styles.get(weight, f"Weight{weight}")
        if font["head"].macStyle & 2:
            style = "Italic" if style == "Regular" else style + " Italic"
        legacy_style = " ".join(word for bit, word in ((1, "Bold"), (2, "Italic"))
                                if font["head"].macStyle & bit) or "Regular"
        legacy_family = family if style == legacy_style else family + " " + style
        postscript = (family + "-" + style).replace(" ", "")
        replacements = {}
        # Optional WWS family/style and variable-font PostScript prefix.
        for obsolete in (21, 22, 25):
            names.removeNames(nameID=obsolete)
    face = family + " " + style
    replacements.update({1: legacy_family, 2: legacy_style, 3: postscript + ";" + version,
                         4: face, 6: postscript, 16: family, 17: style})
    for name_id, value in replacements.items():
        names.removeNames(nameID=name_id)
        names.setName(value, name_id, 3, 1, 0x409)


def render_font(source: Path, target: Path, requested: set[int], strict: bool) -> list[int]:
    """Write the tested subset into the caller's staging area and return missing codepoints."""
    if source.resolve() == target.resolve():
        raise ValueError("字体母版和输出文件必须使用不同路径")
    with source.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    try:
        with TTFont(source, recalcTimestamp=False) as font:
            if font.flavor or not any(tag in font for tag in ("glyf", "CFF ", "CFF2")):
                raise ValueError("请选择包含 TrueType 或 CFF 轮廓的独立 TTF/OTF 字体")
            cmap = font.getBestCmap()
            if not cmap:
                raise ValueError("字体中没有 Unicode 字符映射")
            supported = {cp for cp in requested if cmap.get(cp) not in (None, ".notdef")}
            missing = sorted(requested - supported)
            if not supported:
                raise ValueError("源字体未覆盖本次请求的任何字符")
            if strict and missing:
                raise MissingGlyphsError(missing)

            options = subset.Options()
            options.layout_features = ["*"]
            if digest == BUNDLED_SHA256:
                options.name_IDs = list(range(18))
            else:
                options.name_IDs = options.name_languages = ["*"]
                options.name_legacy = True
            subsetter = subset.Subsetter(options=options)
            subsetter.populate(unicodes=supported)
            subsetter.subset(font)
            if "fvar" in font:
                coordinates = {}
                for axis in font["fvar"].axes:
                    value = axis.defaultValue
                    if axis.axisTag == "wght":
                        value = min(axis.maxValue, max(axis.minValue, 500))
                    coordinates[axis.axisTag] = value
                instantiateVariableFont(font, coordinates, inplace=True)
            if "CFF " in font or "CFF2" in font:
                _convert_cff(font)
            weight = font["OS/2"].usWeightClass
            _rename(font, digest)
            output = BytesIO()
            font.save(output)

        with TTFont(output) as result:
            cmap = result.getBestCmap()
            if ("glyf" not in result or "loca" not in result or "fvar" in result
                    or result["OS/2"].usWeightClass != weight or not cmap
                    or any(cmap.get(cp) in (None, ".notdef") for cp in supported)):
                raise ValueError("生成的 TTF 未通过静态字形、字符映射或字重校验")
        target.write_bytes(output.getvalue())
    except (TTLibError, KeyError, NotImplementedError, AssertionError) as exc:
        raise ValueError(f"无法转换字体 {source.name}：{exc}") from exc
    return missing
