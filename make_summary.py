#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
make_summary.py — собирает сводку проекта для передачи в чат DeepSeek.

Использование:
    python make_summary.py                # текущая папка
    python make_summary.py ./my_project   # указанная папка
    python make_summary.py -o summary.md  # записать в файл
"""

import argparse
import os
import sys
from datetime import datetime
from pathlib import Path

# --- Настройки ---
DESCRIPTION_FILES = ["project.txt", "README.md", "README.txt", "description.txt", "spec.txt"]
CODE_EXT = {
    ".py", ".js", ".ts", ".tsx", ".jsx", ".cs", ".cpp", ".c", ".h", ".hpp",
    ".java", ".kt", ".go", ".rs", ".rb", ".php", ".lua", ".gd", ".shader",
    ".sql", ".html", ".css", ".scss", ".sass", ".json", ".yaml", ".yml",
    ".toml", ".xml", ".sh", ".bat", ".ps1", ".gd", ".tscn", ".tres", ".unity",
}
IGNORE_DIRS = {
    ".git", ".svn", ".hg", "node_modules", "__pycache__", ".venv", "venv",
    "env", ".env", "dist", "build", "out", "bin", "obj", ".idea", ".vscode",
    ".vs", "Library", "Temp", "Logs", "obj", "gradle", ".gradle", ".next",
    ".nuxt", "coverage", ".pytest_cache", ".mypy_cache",
}
IGNORE_FILES = {
    ".DS_Store", "Thumbs.db", "*.pyc", "*.pyo", "*.class", "*.o", "*.obj",
    "*.log", "*.tmp", "*.cache",
}

MAX_FILE_BYTES = 200_000         # файлы больше этого — только метаданные
MAX_CODE_LINES = 400             # если файл длиннее — показываем первые/последние
MAX_TOTAL_CODE_BYTES = 800_000   # общий лимит на код, чтобы сводка не распухла


def human_size(n: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.1f}{unit}"
        n /= 1024
    return f"{n:.1f}TB"


def should_skip_file(name: str) -> bool:
    for pat in IGNORE_FILES:
        if pat.startswith("*"):
            if name.endswith(pat[1:]):
                return True
        elif name == pat:
            return True
    return False


def build_tree(root: Path, prefix: str = "", is_last: bool = True,
               out: list | None = None, depth: int = 0, max_depth: int = 5):
    """Строит ASCII-дерево проекта."""
    if out is None:
        out = []
    if depth > max_depth:
        return out
    try:
        entries = sorted(
            [e for e in root.iterdir()
             if not (e.is_dir() and e.name in IGNORE_DIRS)
             and not (e.is_file() and should_skip_file(e.name))],
            key=lambda e: (not e.is_dir(), e.name.lower())
        )
    except PermissionError:
        out.append(f"{prefix}└── [нет доступа]")
        return out

    for i, entry in enumerate(entries):
        last = (i == len(entries) - 1)
        connector = "└── " if last else "├── "
        if entry.is_dir():
            out.append(f"{prefix}{connector}{entry.name}/")
            build_tree(entry, prefix + ("    " if last else "│   "),
                       last, out, depth + 1, max_depth)
        else:
            try:
                size = entry.stat().st_size
                out.append(f"{prefix}{connector}{entry.name}  ({human_size(size)})")
            except OSError:
                out.append(f"{prefix}{connector}{entry.name}")
    return out


def read_text(path: Path, max_bytes: int | None = None) -> str | None:
    """Пытается прочитать файл как UTF-8, иначе как cp1251."""
    try:
        data = path.read_bytes()
        if max_bytes is not None and len(data) > max_bytes:
            data = data[:max_bytes] + "\n...[обрезано]...".encode("utf-8")
        for enc in ("utf-8", "utf-8-sig", "cp1251", "latin-1"):
            try:
                return data.decode(enc)
            except UnicodeDecodeError:
                continue
    except OSError:
        return None
    return None


def clip_code(text: str, max_lines: int) -> str:
    lines = text.splitlines()
    if len(lines) <= max_lines:
        return text
    head = lines[: max_lines // 2]
    tail = lines[-(max_lines // 2):]
    return "\n".join(head + [f"...[пропущено {len(lines) - max_lines} строк]..."] + tail)


def collect_descriptions(root: Path) -> list[tuple[Path, str]]:
    """Ищет файлы описания проекта и возвращает (путь, содержимое)."""
    found = []
    # сначала в корне
    for name in DESCRIPTION_FILES:
        p = root / name
        if p.is_file():
            text = read_text(p)
            if text:
                found.append((p, text))
    # затем в подпапках (docs/, и т.п.), но без дублей по имени
    seen = {p.name.lower() for p, _ in found}
    for p in root.rglob("*"):
        if not p.is_file():
            continue
        if any(part in IGNORE_DIRS for part in p.parts):
            continue
        if p.name.lower() in {n.lower() for n in DESCRIPTION_FILES}:
            if p.name.lower() in seen:
                continue
            text = read_text(p)
            if text:
                found.append((p, text))
                seen.add(p.name.lower())
    return found


def collect_code_files(root: Path) -> list[Path]:
    files = []
    for p in root.rglob("*"):
        if not p.is_file():
            continue
        if any(part in IGNORE_DIRS for part in p.parts):
            continue
        if should_skip_file(p.name):
            continue
        if p.suffix.lower() in CODE_EXT:
            files.append(p)
    return sorted(files)


def build_summary(root: Path) -> str:
    root = root.resolve()
    lines: list[str] = []
    now = datetime.now().strftime("%Y-%m-%d %H:%M")

    lines.append(f"# Сводка проекта `{root.name}`")
    lines.append("")
    lines.append(f"_Сгенерировано: {now}_")
    lines.append(f"_Путь: `{root}`_")
    lines.append("")

    # --- 1. Описание проекта ---
    descriptions = collect_descriptions(root)
    if descriptions:
        lines.append("## 1. Описание проекта")
        for p, text in descriptions:
            rel = p.relative_to(root).as_posix()
            lines.append("")
            lines.append(f"### 📄 `{rel}`")
            lines.append("```")
            lines.append(text.rstrip())
            lines.append("```")
        lines.append("")
    else:
        lines.append("## 1. Описание проекта")
        lines.append("")
        lines.append("_Файл описания (project.txt / README.md) не найден._")
        lines.append("")

    # --- 2. Структура ---
    lines.append("## 2. Структура папок и файлов")
    lines.append("")
    lines.append("```")
    lines.append(f"{root.name}/")
    lines.extend(build_tree(root))
    lines.append("```")
    lines.append("")

    # --- 3. Код ---
    code_files = collect_code_files(root)
    lines.append(f"## 3. Исходный код ({len(code_files)} файлов)")
    lines.append("")

    total_bytes = 0
    skipped = []
    for p in code_files:
        rel = p.relative_to(root).as_posix()
        try:
            size = p.stat().st_size
        except OSError:
            continue

        if size > MAX_FILE_BYTES:
            skipped.append((rel, size))
            continue
        if total_bytes + size > MAX_TOTAL_CODE_BYTES:
            skipped.append((rel, size))
            continue

        text = read_text(p)
        if text is None:
            skipped.append((rel, size))
            continue

        total_bytes += size
        lines.append(f"### `{rel}`  ({human_size(size)})")
        lines.append("```")
        lines.append(clip_code(text.rstrip(), MAX_CODE_LINES))
        lines.append("```")
        lines.append("")

    if skipped:
        lines.append("### ⚠️ Файлы, не включённые в сводку (слишком большие)")
        lines.append("")
        for rel, size in skipped:
            lines.append(f"- `{rel}` ({human_size(size)})")
        lines.append("")

    # --- 4. Итог ---
    lines.append("## 4. Метаданные")
    lines.append("")
    lines.append(f"- Файлов кода: **{len(code_files)}**")
    lines.append(f"- Всего описаний проекта: **{len(descriptions)}**")
    lines.append(f"- Включено кода: **{human_size(total_bytes)}**")
    lines.append("")
    lines.append("---")
    lines.append("")
    lines.append("**Контекст для продолжения работы:**")
    lines.append("Продолжаем разработку проекта описанного выше. "
                 "Учитывай описание из раздела 1, существующую структуру из раздела 2 "
                 "и уже написанный код из раздела 3.")
    lines.append("")

    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser(description="Собрать сводку проекта для DeepSeek.")
    ap.add_argument("path", nargs="?", default=".", help="Папка проекта (по умолчанию текущая)")
    ap.add_argument("-o", "--output", default=None, help="Файл для записи (по умолчанию stdout)")
    ap.add_argument("--max-depth", type=int, default=5, help="Глубина дерева")
    args = ap.parse_args()

    root = Path(args.path)
    if not root.is_dir():
        print(f"Ошибка: не найдена папка {root}", file=sys.stderr)
        sys.exit(1)

    summary = build_summary(root)

    if args.output:
        out = Path(args.output)
        out.write_text(summary, encoding="utf-8")
        print(f"✅ Сводка записана: {out}  ({human_size(out.stat().st_size)})",
              file=sys.stderr)
        print(f"   Строк: {summary.count(chr(10)) + 1}", file=sys.stderr)
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        print(summary)


if __name__ == "__main__":
    main()