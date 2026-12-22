# Contributing to Pre-Slop

Start with a small failing example. Explain what the person using the interface needs to do, how the issue was detected and what a good first draft would have done. Avoid including private project data in fixtures.

## Run the tests

Use Linux or macOS, Node 22.15+ or 24, and Python 3.10+ in a virtual environment.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
npm ci --ignore-scripts
npx --no-install playwright install chromium
npm test
```

On Linux, use `npx --no-install playwright install --with-deps chromium` if system libraries are missing. Set `CHROMIUM_PATH` to use a system Chromium binary. The test runner uses the pinned Codex CLI for its patch command inside a temporary directory. Tests do not need GitHub credentials. The npm package is marked private to prevent accidental publication to npm.

## Updating Unslop Anything

1. Run `npm run upstream` and review the [release history](https://github.com/erkamyaman/unslop-anything/releases). Check the detector, its exports, the scoring rubric, platform guidance and license for changes.
2. Clone the selected tag into a separate directory. Confirm that the tag resolves to the reviewed commit. The following reproduces the current snapshot from the Pre-Slop repository root.

```sh
git clone --depth 1 --branch v4.0.0 https://github.com/erkamyaman/unslop-anything.git ../unslop-anything
git -C ../unslop-anything rev-parse HEAD
python3 skills/pre-slop/scripts/sync.py ../unslop-anything v4.0.0 8d23bbf9f3dbe877ebd1f934147da6d534c17b06
```

3. For a new release, substitute the reviewed tag and commit. Inspect the resulting diff and remove retired files. Update the prevention table, source links, notices and rule counts. Keep every upstream file byte-identical to the source. Update the root and Codex plugin versions together with the package and lockfile.
4. Run `npm test`. In the reviewed upstream checkout also run `node --test test/*.test.js`. Include results in the pull request. The checks compare the rule IDs with the prevention guide, verify all hashes and exercise the proposed-edit path.

When editing the plugin, use a fresh local Codex configuration to check the marketplace and plugin installation. Review updated hooks before enabling them.
