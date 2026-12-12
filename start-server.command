#!/bin/bash
# Optional macOS double-click entry point; all dependency discovery is in Python.
project_dir="$(cd "$(dirname "$0")" && pwd -P)" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
for candidate in python3 python3.15 python3.14 python3.13 python3.12 python3.11 python3.10 /Library/Frameworks/Python.framework/Versions/Current/bin/python3; do
  if command -v "$candidate" >/dev/null 2>&1; then
    exec "$candidate" "$project_dir/start_server.py" "$@"
  fi
done
printf '%s\n' 'Python 3.10 or newer is required. Install Python and try again.' >&2
exit 1
