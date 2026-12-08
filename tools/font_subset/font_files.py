"""Serialize font tools and publish related project files as one operation."""

import json
import os
import tempfile
from contextlib import contextmanager
from pathlib import Path


@contextmanager
def font_lock(project: Path):
    work = project / "local/font-subset"
    work.mkdir(parents=True, exist_ok=True)
    with (work / "build.lock").open("a+b") as handle:
        handle.seek(0)
        try:
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as exc:
            raise RuntimeError("另一个字体工具正在运行，请在它结束后再试。") from exc
        yield
        # Closing the file also releases the lock when the process exits.


def contents(path: Path) -> bytes | None:
    try:
        return path.read_bytes()
    except FileNotFoundError:
        return None


def print_result(summary: str, paths: list[Path], assets: Path, editor_json: bool) -> None:
    if editor_json:
        urls = ["db://assets/" + path.relative_to(assets).as_posix() for path in paths if path.is_relative_to(assets)]
        print(json.dumps({"summary": summary, "assetUrls": urls}, ensure_ascii=False))
    else:
        print(summary)


def commit_files(changes: dict[Path, tuple[bytes | None, bytes]], project: Path | None = None) -> list[Path]:
    project = project or Path(__file__).resolve().parents[2]
    work = project / "local/font-subset"
    work.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=work) as directory:
        staged = {}
        for path, (before, after) in changes.items():
            if contents(path) != before:
                raise RuntimeError(f"扫描期间文件已变化，请重新运行：{path}")
            if before != after:
                path.parent.mkdir(parents=True, exist_ok=True)
                temporary = Path(directory) / str(len(staged))
                temporary.write_bytes(after)
                staged[path] = temporary

        committed = []
        try:
            for path, temporary in staged.items():
                if contents(path) != changes[path][0]:
                    raise RuntimeError(f"写入前文件已变化，请重新运行：{path}")
                temporary.replace(path)
                committed.append(path)
        except (OSError, RuntimeError, KeyboardInterrupt) as exc:
            failed = []
            for path in reversed(committed):
                before, after = changes[path]
                try:
                    if contents(path) != after:
                        raise RuntimeError("文件被其他程序更改")
                    if before is None:
                        path.unlink()
                    else:
                        backup = staged[path]
                        backup.write_bytes(before)
                        backup.replace(path)
                except (OSError, RuntimeError) as undo_error:
                    failed.append(f"{path}: {undo_error}")
            if failed:
                raise RuntimeError(f"{exc}；以下文件未能还原：" + "、".join(failed)) from exc
            raise
        return committed
