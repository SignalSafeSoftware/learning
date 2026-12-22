import assert from "node:assert/strict";
import process from "node:process";
import console from "node:console";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
// Explicit normal peer roots keep Puck's supported React 18/19 cohort on one runtime.
export const PUCK_PEER_DEPENDENCIES = Object.freeze({
  "@puckeditor/core": "0.24.3",
  "@dnd-kit/react": "0.4.0",
  "@tanstack/react-virtual": "3.14.29",
  "@radix-ui/react-popover": "1.3.1",
  "@tiptap/react": "3.35.1",
  "react-hotkeys-hook": "4.6.2",
  "use-debounce": "9.0.4",
  zustand: "5.1.0",
});
const EDITOR_PACKAGES = [
  "@signalsafe/tree-spec-editor",
  "@signalsafe/tree-spec-editor-react",
];

/** Verify historical archive seals and resolve only exact public registry versions. */
export function editorCohortDependencies(root) {
  const manifest = JSON.parse(
    readFileSync(join(root, "typescript/package.json"), "utf8"),
  );
  const cohort = JSON.parse(
    readFileSync(join(root, "docs/reactflow13-cohort.json"), "utf8"),
  );
  assert.equal(cohort.schemaVersion, 1, "Unknown editor cohort schema");
  assert.deepEqual(
    Object.keys(cohort.packages).sort((left, right) =>
      left.localeCompare(right),
    ),
    EDITOR_PACKAGES,
  );
  assert.equal(
    cohort.reactFlowVersion,
    "13.1.0",
    "The reviewed ReactFlow cohort is required",
  );
  assert.equal(
    manifest.devDependencies["@xyflow/react"],
    cohort.reactFlowVersion,
  );
  const dependencies = { "@xyflow/react": cohort.reactFlowVersion };
  for (const name of EDITOR_PACKAGES) {
    const entry = cohort.packages[name];
    assert.match(entry.version, /^\d+\.\d+\.\d+$/);
    const path = `vendor/reactflow13/${name.slice(1).replace("/", "-")}-${entry.version}.tgz`;
    assert.equal(
      entry.path,
      path,
      "The archive must use its canonical repository path",
    );
    assert.equal(
      manifest.dependencies[name],
      `^${entry.version}`,
      "Runtime dependency ownership must match the candidate",
    );
    assert.equal(
      manifest.devDependencies[name],
      entry.version,
      "The development cohort must use the exact registry version",
    );
    assert.match(entry.sha256, /^[a-f0-9]{64}$/);
    assert.equal(
      entry.source.repository,
      `SignalSafeSoftware/${name.split("/")[1]}`,
    );
    assert.match(entry.source.revision, /^[a-f0-9]{40}$/);
    assert.ok(
      ["library-candidate", "default-qualified"].includes(
        entry.source.qualification,
      ),
      "The actual upstream qualification scope must be recorded",
    );
    const filename = join(root, path);
    assert.ok(
      lstatSync(filename).isFile(),
      "The editor archive must be a regular file",
    );
    assert.equal(
      createHash("sha256").update(readFileSync(filename)).digest("hex"),
      entry.sha256,
      "The editor archive digest differs",
    );
    assert.match(entry.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
    assert.equal(
      createHash("sha512").update(readFileSync(filename)).digest("base64"),
      entry.integrity.slice("sha512-".length),
      "The registry integrity differs from the approved archive",
    );
    assert.equal(
      entry.registryPublished,
      true,
      "The editor cohort must be published",
    );
    assert.equal(
      entry.registryTarball,
      `https://registry.npmjs.org/${name}/-/${name.split("/")[1]}-${entry.version}.tgz`,
    );
    dependencies[name] = entry.version;
  }
  return dependencies;
}

/** Check npm's actual installed identities, including the full peer declaration boundary. */
export function assertInstalledEditorCohort(root, consumer) {
  const cohort = JSON.parse(
    readFileSync(join(root, "docs/reactflow13-cohort.json"), "utf8"),
  );
  const lock = JSON.parse(
    readFileSync(join(consumer, "package-lock.json"), "utf8"),
  );
  for (const name of EDITOR_PACKAGES) {
    const locked = lock.packages[`node_modules/${name}`];
    const approved = cohort.packages[name];
    assert.equal(
      locked.version,
      approved.version,
      "The installed registry version differs",
    );
    assert.equal(
      locked.resolved,
      approved.registryTarball,
      "The installed editor must come from its public registry archive",
    );
    assert.equal(
      locked.integrity,
      approved.integrity,
      "The installed registry archive differs from its approved seal",
    );
    const installed = JSON.parse(
      readFileSync(
        join(consumer, "node_modules", name, "package.json"),
        "utf8",
      ),
    );
    assert.equal(installed.name, name);
    assert.equal(
      installed.version,
      cohort.packages[name].version,
      "An installed editor candidate was replaced",
    );
    assert.equal(installed.peerDependencies["@xyflow/react"], "^13.1.0");
    assert.ok(
      !Object.hasOwn(installed.peerDependencies, "reactflow"),
      "A legacy ReactFlow peer remains",
    );
  }
  const flow = JSON.parse(
    readFileSync(
      join(consumer, "node_modules/@xyflow/react/package.json"),
      "utf8",
    ),
  );
  assert.equal(flow.name, "@xyflow/react");
  assert.equal(flow.version, cohort.reactFlowVersion);
  assertNoLegacyReactFlow(consumer);
}

/** Walk npm's actual installed closure, including aliases, scopes and nested dependencies. */
export function assertNoLegacyReactFlow(consumer) {
  const currentPackage = (name) => {
    assert.equal(typeof name, "string", "An installed package has no identity");
    assert.ok(
      name !== "reactflow" && !name.startsWith("@reactflow/"),
      `${name}: Legacy ReactFlow remains installed`,
    );
  };
  function inspect(directory, scope = "") {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const target = join(directory, entry.name);
      assert.ok(
        entry.isDirectory(),
        "Installed package paths must be real directories",
      );
      if (!scope && entry.name.startsWith("@")) {
        inspect(target, entry.name + "/");
        continue;
      }
      currentPackage(scope + entry.name);
      const installed = JSON.parse(
        readFileSync(join(target, "package.json"), "utf8"),
      );
      currentPackage(installed.name);
      const nested = join(target, "node_modules");
      if (existsSync(nested)) inspect(nested);
    }
  }
  inspect(join(consumer, "node_modules"));
}
export function npmCliPath(
  executable = process.execPath,
  platform = process.platform,
) {
  const location =
    platform === "win32"
      ? "node_modules/npm/bin/npm-cli.js"
      : "../lib/node_modules/npm/bin/npm-cli.js";
  return resolve(dirname(executable), location);
}

// Keep Vite URL rewriting outside the default argument so every shard maps the same branch.
const scriptUrl = import.meta.url;
export function checkNpmArtifact(
  root = fileURLToPath(new URL("../", scriptUrl)),
  dependencyVersions,
) {
  const npmCli = npmCliPath();
  assert.ok(
    statSync(npmCli).isFile(),
    "The active Node installation must include npm",
  );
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
          "--workspaces=false",
        ],
        { encoding: "utf8", cwd: join(root, "typescript") },
      ),
    );
    assert.ok(
      !packed.files.some(
        (file) => file.path.startsWith("src/") || file.path.endsWith(".py"),
      ),
      "Artifact contains wrong-language/source files",
    );
    assert.ok(
      packed.files.some((file) => file.path.endsWith(".d.ts")),
      "Missing declarations",
    );
    const manifest = JSON.parse(
      readFileSync(join(root, "typescript/package.json"), "utf8"),
    );
    assert.ok(
      manifest.exports && Object.keys(manifest.exports).length,
      "Missing exports",
    );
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
      ...(dependencyVersions ?? editorCohortDependencies(root)),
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
      [
        npmCli,
        "install",
        "--ignore-scripts",
        "--strict-peer-deps",
        "--no-audit",
        "--no-fund",
      ],
      { cwd: temporary, stdio: "pipe" },
    );
    execFileSync(
      process.execPath,
      [npmCli, "audit", "--package-lock-only", "--audit-level=info", "--include=dev", "--include=optional", "--include=peer"],
      { cwd: temporary, stdio: "inherit" },
    );
    const installedRoot = join(
      temporary,
      "node_modules",
      "@signalsafe/learning-react",
    );
    assertInstalledEditorCohort(root, temporary);
    const installed = JSON.parse(
      readFileSync(join(installedRoot, "package.json"), "utf8"),
    );
    assert.equal(installed.version, manifest.version);
    assert.deepEqual(installed.exports, manifest.exports);
    for (const entry of Object.values(installed.exports)) {
      if (typeof entry === "string") {
        assert.ok(statSync(join(installedRoot, entry)).isFile());
      } else {
        if (entry.types)
          assert.ok(statSync(join(installedRoot, entry.types)).isFile());
        if (entry.import)
          assert.ok(statSync(join(installedRoot, entry.import)).isFile());
        // Editor modules and their CSS execute in the actual browser artifact rehearsal.
      }
    }
    console.log(
      "Clean installed artifact boundaries, peers and public exports passed",
    );
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
if (process.argv[1] && scriptUrl === pathToFileURL(resolve(process.argv[1])).href) {
  checkNpmArtifact();
}
