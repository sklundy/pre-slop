# Pre-Slop 1.5.0 deployment check

Locate scripts/deploy.cjs beside scripts/detect.cjs in this skill. Run Node 20+ from the project root. Set GATE to the absolute path to deploy.cjs. If only cloud resources are mounted, obtain both scripts from the same trusted plugin release. Keep them outside the artifact. Verify the version with `node "$GATE" --version`.

1. Run `node "$GATE"` before building. It scans the current working tree including untracked supported files. Review the JSON report. Fix blocking findings and check other findings in context. Run the project's own tests, accessibility and rendered checks.
2. After building, run the same command from the unpacked output directory when supported UI files are present. Include this check in packaging before submission. For storefronts, check the exact theme being published. For server-only builds without UI output verify the source and project tests and identify output coverage. Never count an empty scan as success.
3. Run `node "$GATE" -- command arg1 arg2` to launch an existing release command after a successful scan, or run the check immediately before the native publish tool on the same unchanged files. Keep the checked candidate immutable through upload. Record the scanned file digest and deployment result separately.

The scan blocks all detected missing image alternatives, disabled zoom and lazy/high priority conflicts including older findings. It honors detector config and skips .git, .pre-slop, node_modules, .venv, Pods, .gradle and .dart_tool. Symlinks, invalid UTF-8 in supported files, missing or modified detectors and zero coverage stop the scan. The digest covers scanned files only. Unsupported types, runtime behavior and generated content need separate checks. Exit 2 means blocked, 1 means check error. After a pass the wrapper propagates the command status.

## Install before the first build

Run `python3 /path/to/pre-slop/skills/pre-slop/scripts/bootstrap.py` in the project root to preview. Add `--apply` to write files. Repeat the same options on both invocations.

- `--static` uses dist/index.html by default and creates build/ after both checks pass. A recognized static hosting manifest supplies the input directory and switches to build/ automatically. For other hosts set the publish directory yourself.
- For an existing npm build, the installer moves the compiler command to pre-slop:compile. The build wrapper checks the source and the generated directory. Use `--output` with dist, dist/client, out, build or .output/public. Keep the actual output outside the authored source tree where possible. Review postbuild scripts that modify output and check the finished package again.
- `--github` adds a read-only Actions workflow. Protect the branch and require that check in GitHub settings to block merges.
- A custom profile installs the detector and instructions. Connect its checks to the actual build and upload commands before publishing.

Keep .pre-slop outside the served files. A successful build records .pre-slop/receipt.json. An empty project can receive the installer but cannot pass its build. On failure, inspect any old output and rejected files before retrying. The installer refuses conflicting managed files. It does not monitor accounts or guarantee that every agent will invoke it.

## Add source checks to an existing project

From the target root use `python3 /path/to/skills/pre-slop/scripts/install.py --github --npm` to preview. Add `--apply` to install after checking the source. Omit --npm for non-npm projects and --github outside GitHub. Existing differing managed files require review. Keep the license with the detector. Keep .pre-slop outside publicly served files.

For GitHub require the pre-slop status on protected branches after its first successful run. In deployment workflows run the gate in the deploying job before publish. Protect workflow, detector and ignore changes with review. For external builds put the gate first in the actual build command. Independent push deployments and dashboard uploads can bypass CI. Project instructions alone cannot intercept writes.
