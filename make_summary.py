#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
make_summary.py — creates a compact project context and an exact source snapshot.

Usage:
    python make_summary.py
    python make_summary.py ./my_project
    python make_summary.py ./my_project -o summary.md
    python make_summary.py ./my_project -o summary.md --source-dir source_snapshot
    python make_summary.py ./my_project --no-source

The summary is intended to explain the project, not replace its source code.
All eligible source files are copied byte-for-byte into a separate snapshot.
"""

import argparse
import hashlib
import os
import sys
from datetime import datetime
from pathlib import Path

DESCRIPTION_FILES = [
    "project.txt", "README.md", "README.txt", "description.txt", "spec.txt"
]
CODE_EXT = {
    ".py", ".js", ".ts", ".tsx", ".jsx", ".cs", ".cpp", ".c", ".h", ".hpp",
    ".java", ".kt", ".go", ".rs", ".rb", ".php", ".lua", ".gd", ".shader",
    ".sql", ".html", ".css", ".scss", ".sass", ".json", ".yaml", ".yml",
    ".toml", ".xml", ".sh", ".bat", ".ps1", ".tscn", ".tres", ".unity",
}
IGNORE_DIRS = {
    ".git", ".svn", ".hg", "node_modules", "__pycache__", ".venv", "venv",
    "env", ".env", "dist", "build", "out", "bin", "obj", ".idea", ".vscode",
    ".vs", "Library", "Temp", "Logs", "gradle", ".gradle", ".next", ".nuxt",
    "coverage", ".pytest_cache", ".mypy_cache",
}
IGNORE_SUFFIXES = {".pyc", ".pyo", ".class", ".o", ".obj", ".log", ".tmp", ".cache"}
MAX_TREE_DEPTH = 5


def human_size(n: int) -> str:
    value = float(n)
    for unit in ("B", "KB", "MB", "GB"):
        if value < 1024:
            return f"{value:.1f} {unit}"
        value /= 1024
    return f"{value:.1f} TB"


def should_skip_file(path: Path) -> bool:
    return path.name in {".DS_Store", "Thumbs.db"} or path.suffix.lower() in IGNORE_SUFFIXES


def is_ignored_path(path: Path) -> bool:
    return any(part in IGNORE_DIRS for part in path.parts)


def read_text(path: Path) -> str | None:
    try:
        data = path.read_bytes()
    except OSError:
        return None
    for encoding in ("utf-8-sig", "utf-8", "cp1251", "latin-1"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            pass
    return None


def build_tree(root: Path, max_depth: int = MAX_TREE_DEPTH) -> list[str]:
    output: list[str] = []

    def walk(folder: Path, prefix: str = "", depth: int = 0) -> None:
        if depth >= max_depth:
            return
        try:
            entries = sorted(
                (p for p in folder.iterdir()
                 if not (p.is_dir() and p.name in IGNORE_DIRS)
                 and not (p.is_file() and should_skip_file(p))),
                key=lambda p: (not p.is_dir(), p.name.lower()),
            )
        except OSError:
            output.append(f"{prefix}└── [нет доступа]")
            return

        for index, entry in enumerate(entries):
            last = index == len(entries) - 1
            connector = "└── " if last else "├── "
            if entry.is_dir():
                output.append(f"{prefix}{connector}{entry.name}/")
                walk(entry, prefix + ("    " if last else "│   "), depth + 1)
            else:
                try:
                    output.append(
                        f"{prefix}{connector}{entry.name} ({human_size(entry.stat().st_size)})"
                    )
                except OSError:
                    output.append(f"{prefix}{connector}{entry.name}")

    walk(root)
    return output


def collect_descriptions(root: Path) -> list[Path]:
    found: list[Path] = []
    root_names = {name.lower() for name in DESCRIPTION_FILES}

    for name in DESCRIPTION_FILES:
        candidate = root / name
        if candidate.is_file():
            found.append(candidate)

    # Also include matching docs in subfolders, without duplicating root names.
    seen = {p.name.lower() for p in found}
    for path in sorted(root.rglob("*")):
        if not path.is_file() or is_ignored_path(path):
            continue
        if path.name.lower() in root_names and path.name.lower() not in seen:
            found.append(path)
            seen.add(path.name.lower())
    return found


def collect_code_files(root: Path, excluded_output: Path | None = None) -> list[Path]:
    files: list[Path] = []
    excluded_resolved = excluded_output.resolve() if excluded_output else None

    for path in root.rglob("*"):
        if not path.is_file() or is_ignored_path(path) or should_skip_file(path):
            continue
        if path.suffix.lower() not in CODE_EXT:
            continue
        if excluded_resolved and (
            path.resolve() == excluded_resolved
            or excluded_resolved in path.resolve().parents
        ):
            continue
        files.append(path)
    return sorted(files, key=lambda p: p.relative_to(root).as_posix().lower())


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def make_source_snapshot(root: Path, files: list[Path], destination: Path) -> tuple[int, int]:
    destination.mkdir(parents=True, exist_ok=True)
    total_bytes = 0
    copied = 0

    for source in files:
        relative = source.relative_to(root)
        target = destination / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        try:
            data = source.read_bytes()
            target.write_bytes(data)
        except OSError as exc:
            print(f"Предупреждение: не удалось скопировать {relative}: {exc}", file=sys.stderr)
            continue
        total_bytes += len(data)
        copied += 1

    return copied, total_bytes


def build_summary(root: Path, files: list[Path], descriptions: list[Path],
                  source_dir: Path | None, copied_count: int | None,
                  copied_bytes: int | None, max_depth: int) -> str:
    lines: list[str] = []
    lines += [
        f"# Контекст проекта `{root.name}`",
        "",
        f"_Сгенерировано: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}_",
        f"_Корневая папка: `{root}`_",
        "",
        "> Этот документ описывает проект и перечисляет исходники. Он не заменяет исходный код.",
        "",
        "## 1. Документация проекта",
        "",
    ]

    if descriptions:
        lines.append("Найдены следующие файлы документации. Их содержимое намеренно не дублируется "
                     "в этой сводке: прикладывай нужные документы отдельно, если задача зависит от них.")
        lines.append("")
        for path in descriptions:
            try:
                size = path.stat().st_size
                rel = path.relative_to(root).as_posix()
                content = read_text(path)
                line_count = len(content.splitlines()) if content is not None else "не удалось прочитать"
                lines.append(f"- `{rel}` — {human_size(size)}, строк: {line_count}")
            except OSError:
                lines.append(f"- `{path.relative_to(root).as_posix()}` — метаданные недоступны")
    else:
        lines.append("Файлы описания проекта не найдены.")

    lines += [
        "",
        "## 2. Структура проекта",
        "",
        "```text",
        f"{root.name}/",
        *build_tree(root, max_depth),
        "```",
        "",
        "## 3. Реестр исходных файлов",
        "",
        f"Всего найдено файлов с поддерживаемыми расширениями: **{len(files)}**.",
        "",
        "| Файл | Размер | Строк | SHA-256 (первые 12 символов) |",
        "|---|---:|---:|---|",
    ]

    for path in files:
        relative = path.relative_to(root).as_posix()
        try:
            size = path.stat().st_size
            content = read_text(path)
            count = str(len(content.splitlines())) if content is not None else "не текст"
            digest = sha256_file(path)[:12]
            lines.append(f"| `{relative}` | {human_size(size)} | {count} | `{digest}` |")
        except OSError:
            lines.append(f"| `{relative}` | недоступен | — | — |")

    lines += ["", "## 4. Снимок исходников", ""]
    if source_dir is not None and copied_count is not None:
        lines += [
            f"- Папка со снимком: `{source_dir}`",
            f"- Успешно скопировано файлов: **{copied_count} из {len(files)}**",
            f"- Общий размер снимка: **{human_size(copied_bytes or 0)}**",
            "- Файлы скопированы без обрезания и изменения содержимого.",
        ]
        if copied_count != len(files):
            lines.append("- **ВНИМАНИЕ:** часть файлов не удалось скопировать; смотри сообщения скрипта.")
    else:
        lines.append("Снимок исходников отключён. Передавай исходные файлы отдельно.")

    lines += [
        "",
        "## 5. Инструкция для AI-ассистента",
        "",
        "- Не считай эту сводку полным исходным кодом.",
        "- Перед изменением открывай актуальные исходные файлы из снимка или вложений.",
        "- Не придумывай содержимое функций и файлов, которых нет в доступных материалах.",
        "- Сохраняй существующую архитектуру и совместимость, если задача прямо не требует обратного.",
        "- При исправлении проверяй связанные вызовы, состояния, события и зависимости.",
        "- Если нужного файла или участка кода нет, сначала запроси его, а не реконструируй по догадкам.",
        "",
    ]
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Создать компактную сводку проекта и отдельную полную копию исходников."
    )
    parser.add_argument("path", nargs="?", default=".", help="Папка проекта")
    parser.add_argument("-o", "--output", default="summary.md", help="Путь к сводке (по умолчанию summary.md)")
    parser.add_argument("--source-dir", default=None,
                        help="Папка снимка исходников (по умолчанию <имя_сводки>_source)")
    parser.add_argument("--no-source", action="store_true", help="Не создавать копию исходников")
    parser.add_argument("--max-depth", type=int, default=MAX_TREE_DEPTH, help="Глубина дерева проекта")
    args = parser.parse_args()

    root = Path(args.path).resolve()
    if not root.is_dir():
        parser.error(f"не найдена папка проекта: {root}")

    output = Path(args.output).resolve()
    if output.parent.exists() is False:
        output.parent.mkdir(parents=True, exist_ok=True)

    # Do not accidentally include a previous generated source snapshot.
    source_dir = None
    if not args.no_source:
        source_dir = Path(args.source_dir).resolve() if args.source_dir else output.with_name(
            output.stem + "_source"
        )

    files = collect_code_files(root, excluded_output=source_dir)
    descriptions = collect_descriptions(root)

    copied_count = copied_bytes = None
    if source_dir is not None:
        copied_count, copied_bytes = make_source_snapshot(root, files, source_dir)

    summary = build_summary(
        root, files, descriptions, source_dir, copied_count, copied_bytes, args.max_depth
    )
    output.write_text(summary, encoding="utf-8")

    print(f"Сводка: {output} ({human_size(output.stat().st_size)})")
    print(f"Строк в сводке: {len(summary.splitlines())}")
    if source_dir is not None:
        print(f"Исходники: {source_dir} ({copied_count}/{len(files)} файлов, "
              f"{human_size(copied_bytes or 0)})")
    print("Проверка: исходники в снимке копируются целиком; ограничения по строкам и размеру сняты.")


if __name__ == "__main__":
    main()
