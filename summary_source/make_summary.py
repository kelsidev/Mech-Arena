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
import re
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




# Static module overview. This is intentionally heuristic, not a full parser.
FILE_HINTS = {
    'main': 'Точка входа: запускает приложение и связывает основные компоненты.',
    'index': 'Входной или индексный файл; вероятно, подключает основные части проекта.',
    'game': 'Игровая логика или управление игровым процессом.',
    'loop': 'Игровой цикл или повторяющееся обновление приложения.',
    'input': 'Обработка пользовательского ввода и управляющих действий.',
    'state': 'Хранение или управление состоянием приложения.',
    'player': 'Логика, состояние или поведение игрока.',
    'enemy': 'Логика, состояние или поведение противников.',
    'projectile': 'Логика снарядов, их движения и взаимодействий.',
    'bullet': 'Логика пуль или других боевых снарядов.',
    'weapon': 'Оружие, его параметры и поведение.',
    'combat': 'Боевые взаимодействия, атаки и нанесение урона.',
    'damage': 'Расчёт или применение урона.',
    'collision': 'Обнаружение и обработка столкновений.',
    'physics': 'Физические расчёты и движение объектов.',
    'spawn': 'Создание и размещение игровых объектов.',
    'spawning': 'Создание и размещение игровых объектов.',
    'render': 'Отрисовка сцены или графических объектов.',
    'renderer': 'Отрисовка сцены или графических объектов.',
    'draw': 'Отрисовка графики.',
    'particle': 'Система частиц и визуальных эффектов.',
    'particles': 'Система частиц и визуальных эффектов.',
    'effect': 'Визуальные или игровые эффекты.',
    'effects': 'Визуальные или игровые эффекты.',
    'audio': 'Звуковое сопровождение и управление аудио.',
    'sound': 'Воспроизведение и управление звуками.',
    'music': 'Музыкальное сопровождение.',
    'menu': 'Меню и навигация по интерфейсу.',
    'hud': 'Игровой интерфейс поверх игрового поля (HUD).',
    'ui': 'Пользовательский интерфейс.',
    'button': 'Кнопки и обработка действий интерфейса.',
    'level': 'Данные или логика игрового уровня.',
    'map': 'Карта, игровое пространство или его генерация.',
    'world': 'Игровой мир и его окружение.',
    'camera': 'Положение, движение или параметры камеры.',
    'save': 'Сохранение данных.',
    'storage': 'Хранение и загрузка данных.',
    'config': 'Настройки и конфигурация проекта.',
    'settings': 'Настройки приложения или игры.',
    'upgrade': 'Улучшения и изменение характеристик.',
    'progression': 'Прогресс игрока или развитие игрового процесса.',
    'shop': 'Магазин и связанные с ним покупки/обмен.',
    'math': 'Математические вспомогательные функции.',
    'utils': 'Общие вспомогательные функции.',
    'helpers': 'Вспомогательные функции общего назначения.',
    'constants': 'Общие константы проекта.',
    'types': 'Объявления типов и структур данных.',
}


def leading_comment(source: str, suffix: str) -> str | None:
    text = source.lstrip('\ufeff \t\r\n')
    block = ''
    if text.startswith(('/**', '/*')) and '*/' in text:
        block = text[:text.find('*/') + 2]
    elif text.startswith('//'):
        rows = []
        for row in text.splitlines():
            if row.lstrip().startswith('//'):
                rows.append(row)
            elif row.strip():
                break
        block = '\n'.join(rows)
    elif suffix in {'.py', '.sh', '.rb', '.yaml', '.yml', '.toml'} and text.startswith('#'):
        rows = []
        for row in text.splitlines():
            if row.lstrip().startswith('#'):
                rows.append(row)
            elif row.strip():
                break
        block = '\n'.join(rows)
    if not block:
        return None
    block = re.sub(r'^\s*/\*+|\*/\s*$', '', block, flags=re.S)
    block = re.sub(r'^\s*//\s?', '', block, flags=re.M)
    block = re.sub(r'^\s*#\s?', '', block, flags=re.M)
    block = re.sub(r'^\s*\*\s?', '', block, flags=re.M)
    block = ' '.join(x.strip() for x in block.splitlines() if x.strip())
    return block[:400] or None


def static_imports(source: str, suffix: str) -> list[str]:
    patterns = []
    if suffix in {'.js', '.jsx', '.ts', '.tsx'}:
        patterns = [
            r"(?m)^\s*import\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['\"]([^'\"]+)['\"]",
            r"(?m)^\s*export\s+[\s\S]*?\s+from\s+['\"]([^'\"]+)['\"]",
            r"\b(?:import|require)\s*\(\s*['\"]([^'\"]+)['\"]\s*\)",
        ]
    elif suffix == '.py':
        patterns = [r"(?m)^\s*from\s+([.\w]+)\s+import\b", r"(?m)^\s*import\s+([.\w]+)"]
    elif suffix in {'.java', '.kt'}:
        patterns = [r"(?m)^\s*import\s+([\w.*]+)"]
    elif suffix == '.cs':
        patterns = [r"(?m)^\s*using\s+([\w.]+)\s*;"]
    elif suffix == '.gd':
        patterns = [r"(?m)^\s*(?:preload|load)\s*\(\s*['\"]([^'\"]+)['\"]"]
    found = []
    for pattern in patterns:
        for match in re.finditer(pattern, source):
            value = match.group(1)
            if value not in found:
                found.append(value)
    return found[:30]


def static_symbols(source: str, suffix: str) -> list[str]:
    patterns = []
    if suffix in {'.js', '.jsx', '.ts', '.tsx'}:
        patterns = [r'(?m)^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+(\w+)',
                    r'(?m)^\s*(?:export\s+)?(?:default\s+)?class\s+(\w+)',
                    r'(?m)^\s*export\s+(?:const|let|var)\s+(\w+)']
    elif suffix == '.py':
        patterns = [r'(?m)^\s*(?:async\s+)?def\s+(\w+)', r'(?m)^\s*class\s+(\w+)']
    elif suffix == '.gd':
        patterns = [r'(?m)^\s*func\s+(\w+)', r'(?m)^\s*class_name\s+(\w+)']
    elif suffix in {'.java', '.kt', '.cs'}:
        patterns = [r'(?m)^\s*(?:public\s+|private\s+|protected\s+)?(?:static\s+)?class\s+(\w+)',
                    r'(?m)^\s*(?:public|protected)\s+(?:static\s+)?[\w<>?\[\]]+\s+(\w+)\s*\(']
    names = []
    for pattern in patterns:
        for match in re.finditer(pattern, source):
            if match.group(1) not in names:
                names.append(match.group(1))
    return names[:18]


def describe_file(path: Path, source: str, symbols: list[str]) -> tuple[str, str]:
    comment = leading_comment(source, path.suffix.lower())
    if comment:
        return comment, 'комментарий в начале файла'
    stem = path.stem.lower().replace('-', '_')
    parts = set(re.split(r'[/_.-]+', path.as_posix().lower()))
    for key in sorted(FILE_HINTS, key=len, reverse=True):
        if stem == key or key in parts or stem.startswith(key + '_') or stem.endswith('_' + key):
            return FILE_HINTS[key], 'эвристика по имени и расположению'
    if symbols:
        return 'Содержит объявления: ' + ', '.join(symbols[:5]) + '.', 'названия объявлений в коде'
    if path.suffix.lower() in {'.json', '.yaml', '.yml', '.toml'}:
        return 'Файл структурированных данных или настроек.', 'тип файла'
    return 'Назначение автоматически не определено; требуется просмотр содержимого.', 'недостаточно признаков'


def resolve_local_imports(path: Path, imports: list[str], root: Path, known: set[str]) -> list[str]:
    result = []
    for value in imports:
        if not value.startswith('.'):
            continue
        candidate = path.parent / value
        options = [candidate]
        if not candidate.suffix:
            options += [candidate.with_suffix(ext) for ext in ('.js', '.jsx', '.ts', '.tsx', '.json', '.css')]
            options += [candidate / ('index' + ext) for ext in ('.js', '.jsx', '.ts', '.tsx')]
        for option in options:
            try:
                rel = option.resolve().relative_to(root).as_posix()
            except (ValueError, OSError):
                continue
            if rel in known:
                result.append(rel)
                break
    return result


def build_summary(root: Path, files: list[Path], descriptions: list[Path],
                  source_dir: Path | None, copied_count: int | None,
                  copied_bytes: int | None, max_depth: int) -> str:
    known = {p.relative_to(root).as_posix() for p in files}
    analyses = []
    for path in files:
        source = read_text(path)
        rel = path.relative_to(root).as_posix()
        if source is None:
            analyses.append((rel, 'Не удалось прочитать файл как текст.', 'ошибка чтения', '—', '—', [], [], []))
            continue
        imports = static_imports(source, path.suffix.lower())
        symbols = static_symbols(source, path.suffix.lower())
        description, evidence = describe_file(path, source, symbols)
        local = resolve_local_imports(path, imports, root, known)
        try:
            size = human_size(path.stat().st_size)
        except OSError:
            size = 'недоступен'
        analyses.append((rel, description, evidence, size, len(source.splitlines()), symbols, imports, local))

    lines = [f"# Контекст проекта `{root.name}`", "",
             f"_Сгенерировано: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}_",
             f"_Корневая папка: `{root}`_", "",
             "> Описания файлов приблизительные и предназначены для предварительного выбора модулей. Это не замена чтению исходного кода.", "",
             "## 1. Документация проекта", ""]
    if descriptions:
        lines += ["Содержимое документов не дублируется. Прикладывай нужную документацию отдельно, если задача зависит от неё:", ""]
        for path in descriptions:
            content = read_text(path)
            count = len(content.splitlines()) if content is not None else 'не удалось прочитать'
            try:
                size = human_size(path.stat().st_size)
            except OSError:
                size = 'недоступен'
            lines.append(f"- `{path.relative_to(root).as_posix()}` — {size}, строк: {count}")
    else:
        lines.append("Файлы описания проекта не найдены.")

    lines += ["", "## 2. Структура проекта", "", "```text", f"{root.name}/",
              *build_tree(root, max_depth), "```", "",
              "## 3. Карта модулей и назначение файлов", "",
              "Описание берётся из комментария в начале файла, если он есть; иначе используется эвристика по имени, пути и объявлениям.", ""]
    for rel, description, evidence, size, count, symbols, imports, local in analyses:
        lines += [f"### `{rel}`", f"- **Назначение:** {description}",
                  f"- **Основание:** {evidence}", f"- **Размер:** {size}; строк: {count}"]
        if symbols:
            lines.append("- **Обнаруженные функции/классы:** " + ", ".join(f"`{x}`" for x in symbols))
        if local:
            lines.append("- **Локальные зависимости:** " + ", ".join(f"`{x}`" for x in local))
        elif imports:
            lines.append("- **Импорты:** " + ", ".join(f"`{x}`" for x in imports[:12]))
        lines.append("")

    lines += ["## 4. Реестр исходников", "", f"Всего файлов: **{len(files)}**.", "",
              "| Файл | Размер | Строк | SHA-256 (первые 12 символов) |",
              "|---|---:|---:|---|"]
    for path in files:
        rel = path.relative_to(root).as_posix()
        try:
            content = read_text(path)
            count = len(content.splitlines()) if content is not None else 'не текст'
            lines.append(f"| `{rel}` | {human_size(path.stat().st_size)} | {count} | `{sha256_file(path)[:12]}` |")
        except OSError:
            lines.append(f"| `{rel}` | недоступен | — | — |")

    lines += ["", "## 5. Снимок исходников", ""]
    if source_dir is not None and copied_count is not None:
        lines += [f"- Папка со снимком: `{source_dir}`",
                  f"- Успешно скопировано файлов: **{copied_count} из {len(files)}**",
                  f"- Общий размер снимка: **{human_size(copied_bytes or 0)}**",
                  "- Исходники копируются без программного обрезания."]
        if copied_count != len(files):
            lines.append("- **ВНИМАНИЕ:** часть файлов не удалось скопировать; смотри сообщения скрипта.")
    else:
        lines.append("Снимок исходников отключён.")
    lines += ["", "## 6. Инструкция для AI-ассистента", "",
              "- Используй карту модулей только для предварительного выбора файлов.",
              "- Перед изменением обязательно читай актуальный исходный код выбранных файлов.",
              "- Учитывай локальные зависимости; не ограничивайся файлом, название которого совпало с задачей.",
              "- Не считай эвристические описания гарантированно точными.",
              "- Не придумывай содержимое функций и файлов, которых нет в доступных материалах.",
              "- Если нужный файл отсутствует, запроси его, а не реконструируй по догадкам.", ""]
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
