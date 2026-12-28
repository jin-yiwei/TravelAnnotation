"""Validate PR metadata as data only, without evaluating shell expressions."""
import json
import os
import re
import sys
from pathlib import Path

TYPES = "feat|fix|refactor|perf|docs|test|ci|chore"


def errors(pr):
    messages = []
    if pr["base"]["ref"] != "main":
        messages.append("Target main.")
    if not re.fullmatch(rf"({TYPES})/[a-z0-9]+(?:-[a-z0-9]+)*", pr["head"]["ref"]):
        messages.append(f"Branch must use ({TYPES})/kebab-case, e.g. fix/map-labels.")
    if not re.fullmatch(rf"({TYPES})(?:\([a-z0-9-]+\))?!?: \S.*", pr["title"]):
        messages.append(f"Title must use ({TYPES}): description, e.g. fix: stabilize map labels.")
    body = re.sub(r"<!--.*?-->", "", pr.get("body") or "", flags=re.S)
    chunks = re.split(r"^##[ \t]+", body, flags=re.M)[1:]
    sections = {name.strip() for section in chunks
                for name, _, content in [section.partition("\n")] if content.strip()}
    for name in ("Summary", "Changes", "Testing"):
        if name not in sections:
            messages.append(f"Add a non-empty '## {name}' section. See CONTRIBUTING.md.")
    return messages


if __name__ == "__main__":
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    issues = errors(event["pull_request"])
    for issue in issues:
        print("::error::" + issue)
    sys.exit(bool(issues))
