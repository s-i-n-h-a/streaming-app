#!/bin/bash
# Finder may start .command files in the user's home directory with a minimal PATH.
set -u
project_dir="$(cd "$(dirname "$0")" && pwd -P)" || exit 1
cd "$project_dir" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"

check_python() {
  env PYTHONPATH="$2" "$1" -c 'import sys; assert sys.version_info >= (3, 10); import flask, werkzeug; from importlib.metadata import version; version("flask"); version("werkzeug")' >/dev/null 2>&1
}

chosen_python=''
chosen_pythonpath=''
try_python() {
  local candidate="$1"
  [ -n "$candidate" ] || return 1
  if check_python "$candidate" "${PYTHONPATH:-}"; then
    chosen_python="$candidate"
    chosen_pythonpath="${PYTHONPATH:-}"
    return 0
  fi
  if [ -d "$project_dir/.deps" ] && check_python "$candidate" "$project_dir/.deps${PYTHONPATH:+:$PYTHONPATH}"; then
    chosen_python="$candidate"
    chosen_pythonpath="$project_dir/.deps${PYTHONPATH:+:$PYTHONPATH}"
    return 0
  fi
  return 1
}

if [ -n "${PYTHON:-}" ]; then
  if ! try_python "$PYTHON"; then
    printf 'The Python specified by PYTHON cannot load Flask and Werkzeug with package metadata (Python 3.10+ is required): %s\n' "$PYTHON" >&2
    exit 1
  fi
else
  if [ -x "$project_dir/.venv/bin/python3" ]; then
    try_python "$project_dir/.venv/bin/python3" || true
  fi
  if [ -z "$chosen_python" ]; then
    for candidate in "$(command -v python3 || true)" "$(command -v python3.15 || true)" "$(command -v python3.14 || true)" "$(command -v python3.13 || true)" "$(command -v python3.12 || true)" "$(command -v python3.11 || true)" "$(command -v python3.10 || true)" /opt/homebrew/bin/python3 /usr/local/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3 /usr/bin/python3; do
      [ -x "$candidate" ] || continue
      if try_python "$candidate"; then break; fi
    done
  fi
fi

if [ -z "$chosen_python" ]; then
  printf '%s\n' 'Could not find Python 3.10+ with working Flask and Werkzeug dependencies.' \
    'From the project directory, create a local environment and install dependencies:' \
    '  python3 -m venv .venv' \
    '  .venv/bin/python -m pip install -r backend/requirements.txt' >&2
  exit 1
fi

case "$#:$*" in
  0:)
    printf 'Starting server using %s\n' "$chosen_python"
    exec env PYTHONPATH="$chosen_pythonpath" "$chosen_python" "$project_dir/backend/web_server.py" ;;
  1:--check)
    printf 'Server dependencies are available using %s\n' "$chosen_python" ;;
  1:--setup-demo)
    exec env PYTHONPATH="$chosen_pythonpath" "$chosen_python" "$project_dir/backend/demo_setup.py" --yes ;;
  *) printf 'Usage: ./start-server.command [--check|--setup-demo]\n' >&2; exit 2 ;;
esac
