"""Use the pinned Codex CLI patch command on POSIX when installed by npm."""
from pathlib import Path
import subprocess
import tempfile
import os
import sys

root = Path(__file__).resolve().parents[1]
binaries = list((root / 'node_modules/@openai').glob('codex-*/vendor/*/bin/codex'))
with tempfile.TemporaryDirectory(prefix='pre-slop-cli-') as directory:
    if len(binaries) == 1:
        (Path(directory) / 'apply_patch').symlink_to(binaries[0])
        os.environ['PATH'] = directory + os.pathsep + os.environ['PATH']
    sys.exit(subprocess.call([sys.executable, '-B', str(root/'skills/pre-slop/scripts/test_guard.py'), '-v']))
