import assert from "node:assert/strict";
import process from "node:process";
import console from "node:console";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
// Explicit normal peer roots keep Puck's supported React 18/19 cohort on one runtime.
export const PUCK_PEER_DEPENDENCIES = Object.freeze({
  "@dnd-kit/react": "0.4.0",
  "@tanstack/react-virtual": "3.14.29",
  "@radix-ui/react-popover": "1.3.1",
  "@tiptap/react": "3.35.1",
  "react-hotkeys-hook": "4.6.2",
  "use-debounce": "9.0.4",
  zustand: "5.1.0",
});
export function npmCliPath(executable = process.execPath, platform = process.platform) {
  const location =
    platform === "win32"
      ? "node_modules/npm/bin/npm-cli.js"
      : "../lib/node_modules/npm/bin/npm-cli.js";
  return resolve(dirname(executable), location);
}
export function checkNpmArtifact(
  root = fileURLToPath(new URL("../", import.meta.url)),
  dependencyArtifacts = {},
) {
  const npmCli = npmCliPath();
  assert.ok(statSync(npmCli).isFile(), "The active Node installation must include npm");
  const temporary = mkdtempSync(join(tmpdir(), "learning-react-artifact-"));
  try {
    const [packed] = JSON.parse(
      execFileSync(
        process.execPath,
        [
          npmCli,
          "pack",
          "--json",
          "--ignore-scripts",
          "--pack-destination",
          temporary,
          "--workspace",
          "@signalsafe/learning-react",
        ],
        { encoding: "utf8", cwd: root },
      ),
    );
    assert.ok(
      !packed.files.some((file) => file.path.startsWith("src/") || file.path.endsWith(".py")),
      "Artifact contains wrong-language/source files",
    );
    assert.ok(
      packed.files.some((file) => file.path.endsWith(".d.ts")),
      "Missing declarations",
    );
    const manifest = JSON.parse(readFileSync(join(root, "typescript/package.json"), "utf8"));
    assert.ok(manifest.exports && Object.keys(manifest.exports).length, "Missing exports");
    for (const dependency of [
      "@signalsafe/learning-core",
      "@signalsafe/platform-core",
      "@signalsafe/platform-react",
    ]) {
      assert.ok(
        Object.hasOwn(manifest.dependencies ?? {}, dependency),
        `${dependency}: defining dependency must be declared`,
      );
    }
    for (const retired of ["./form", "./lessons"])
      assert.ok(
        !Object.hasOwn(manifest.exports, retired),
        `${retired}: retired form APIs must not be forwarded`,
      );
    // A normal clean install exercises npm's actual peer parser and resolver.
    // Hoisted/symlinked source dependencies cannot detect invalid published ranges.
    const dependencies = {
      "@signalsafe/learning-react": `file:${join(temporary, packed.filename)}`,
      react: "18.3.1",
      "react-dom": "18.3.1",
      "react-bootstrap": "2.10.10",
      ...PUCK_PEER_DEPENDENCIES,
      ...dependencyArtifacts,
    };
    writeFileSync(
      join(temporary, "package.json"),
      JSON.stringify({
        private: true,
        type: "module",
        dependencies,
      }),
    );
    execFileSync(
      process.execPath,
      [npmCli, "install", "--ignore-scripts", "--strict-peer-deps", "--no-audit", "--no-fund"],
      { cwd: temporary, stdio: "pipe" },
    );
    const installedRoot = join(temporary, "node_modules", "@signalsafe/learning-react");
    const installed = JSON.parse(readFileSync(join(installedRoot, "package.json"), "utf8"));
    assert.equal(installed.version, manifest.version);
    assert.deepEqual(installed.exports, manifest.exports);
    for (const entry of Object.values(installed.exports)) {
      if (typeof entry === "string") {
        assert.ok(statSync(join(installedRoot, entry)).isFile());
      } else {
        if (entry.types) assert.ok(statSync(join(installedRoot, entry.types)).isFile());
        if (entry.import) assert.ok(statSync(join(installedRoot, entry.import)).isFile());
        // Editor modules and their CSS execute in the actual browser artifact rehearsal.
      }
    }
    console.log("Clean installed artifact boundaries, peers and public exports passed");
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  checkNpmArtifact();
}
