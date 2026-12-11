#!/bin/bash
cd "$(dirname "$0")"
export PYTHONPATH="$PWD/.deps${PYTHONPATH:+:$PYTHONPATH}"
python3 backend/web_server.py
