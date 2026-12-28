"""Compute the next stable release from Git tags without writing to Git."""
import argparse
import re
import subprocess


def next_tag(tags, bump):
    number = r"(0|[1-9][0-9]*)"
    versions = [tuple(map(int, match.groups())) for tag in tags
                if (match := re.fullmatch("v" + r"\.".join([number] * 3), tag))]
    if not versions:
        return "v1.0.0"
    parts = list(max(versions))
    index = ("major", "minor", "patch").index(bump)
    parts[index] += 1
    parts[index+1:] = [0] * (2-index)
    return "v" + ".".join(map(str, parts))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("bump", choices=("patch", "minor", "major"))
    args = parser.parse_args()
    tags = subprocess.check_output(["git", "tag", "--list"], text=True).splitlines()
    print(next_tag(tags, args.bump))
