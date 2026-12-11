#!/bin/bash
cd "$(dirname "$0")"
if [ -x "$PWD/.tools/node/bin/node" ]; then
  export PATH="$PWD/.tools/node/bin:$PATH"
fi
npm run dev -- --host 127.0.0.1
