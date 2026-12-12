#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PYTHONPATH="$PWD/.deps${PYTHONPATH:+:$PYTHONPATH}"

supports_python() {
  "$1" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' >/dev/null 2>&1
}

python_executable=""
if [ -n "${PYTHON:-}" ]; then
  if supports_python "$PYTHON"; then
    python_executable="$PYTHON"
  else
    echo "PYTHON must point to a Python 3.10+ executable: $PYTHON" >&2
    exit 1
  fi
else
  for candidate in python3 python3.15 python3.14 python3.13 python3.12 python3.11 python3.10 \
    /Library/Frameworks/Python.framework/Versions/Current/bin/python3; do
    if command -v "$candidate" >/dev/null 2>&1 && supports_python "$candidate"; then
      python_executable="$candidate"
      break
    fi
  done
fi

if [ -z "$python_executable" ]; then
  echo "Python 3.10 or newer is required. Install it, or set PYTHON to its executable path." >&2
  exit 1
fi

case "$#:$*" in
  0:) exec "$python_executable" backend/web_server.py ;;
  1:--setup-demo) exec "$python_executable" backend/demo_setup.py --yes ;;
  *) echo "Usage: ./start-server.command [--setup-demo]" >&2; exit 2 ;;
esac
