"""Manage only the two local campus services."""
import argparse
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["up", "stop", "remove"])
    parser.add_argument("--bridge", action="store_true")
    args = parser.parse_args()
    command = ["docker", "compose", "-p", "faran-campus", "-f", str(ROOT / "compose.campus.yaml")]
    if args.action == "remove":
        if input("Delete campus containers and Paperclip data? / داده‌ها پاک شوند؟ [yes/N] ").strip() != "yes":
            return
        command += ["down", "--volumes"]
    elif args.action == "up":
        command += ["up", "-d", "--build", "--wait", "--wait-timeout", "300"]
    else:
        command += ["stop"]
    import os
    subprocess.run(command, cwd=ROOT, check=True,
                   env=dict(os.environ, FARAN_PAPERCLIP="on" if args.bridge else "off"))


if __name__ == "__main__":
    main()
