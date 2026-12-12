#!/usr/bin/env python3
"""Rename screenshots exported from a UI-test result bundle to their step names.

    xcrun xcresulttool export attachments --path UITests.xcresult --output-path ui-shots
    python3 scripts/name_attachments.py ui-shots

xcresulttool writes files with random names plus a manifest.json that maps each
file to its test and attachment name. This copies them to <dir>/steps/<test>/<name>.png
so they can be reviewed in order.
"""
import json
import re
import shutil
import sys
from pathlib import Path


def walk(node, test=None):
    if isinstance(node, dict):
        test = node.get("testIdentifier", test)
        if "exportedFileName" in node:
            yield test, node
        for value in node.values():
            yield from walk(value, test)
    elif isinstance(node, list):
        for item in node:
            yield from walk(item, test)


def main(folder: str) -> None:
    root = Path(folder)
    manifest = root / "manifest.json"
    if not manifest.exists():
        print("No manifest.json; nothing exported.")
        return
    count = 0
    for test, item in walk(json.loads(manifest.read_text())):
        source = root / item["exportedFileName"]
        if not source.exists():
            continue
        name = item.get("suggestedHumanReadableName") or item["exportedFileName"]
        # Skip XCTest's internal per-tap records; keep screenshots, failure notes and recordings.
        if name.startswith(("Synthesized Event", "UI Snapshot")):
            continue
        # "onboarding-01-welcome_0_<UUID>.png" -> "onboarding-01-welcome.png"
        name = re.sub(r"_\d+_[0-9A-Fa-f-]{36}", "", name)
        # GitHub artifacts refuse " : < > | * ? and line breaks in file names.
        name = re.sub(r'[":<>|*?\r\n]', "_", name)
        if item.get("isAssociatedWithFailure"):
            name = "FAILURE-" + name
        test_name = re.sub(r"[^A-Za-z0-9_-]+", "-", (test or "unknown").split("/")[-1]).strip("-")
        target = root / "steps" / test_name / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
        count += 1
    print(f"{count} attachments -> {root / 'steps'}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "ui-shots")
