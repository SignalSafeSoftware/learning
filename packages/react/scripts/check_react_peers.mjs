import { checkBuildPaths, checkNpmMatcher, matcherOverride } from "../../../scripts/check-paths.mjs";
import { corePin } from "../../../scripts/release-policy.mjs";
import { packForConsumer } from "../../../scripts/release.mjs";
import assert from "node:assert/strict";
import console from "node:console";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import {
  mkdirSync,
  statSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  assertInstalledEditorCohort,
  assertRegistryCore,
  registryCore,
  editorCohortDependencies,
  npmCliPath,
} from "./check_npm_artifact.mjs";

// Keep Vite URL rewriting outside the default argument so every shard maps the same branch.
const scriptUrl = import.meta.url;
export function checkReactPeers(
  root = fileURLToPath(new URL("../", scriptUrl)),
  dependencyVersions = editorCohortDependencies(root),
  rehearsalDir = null,
) {
  const npmCli = npmCliPath();
  const manifest = JSON.parse(
    readFileSync(join(root, "typescript/package.json"), "utf8"),
  );
  const temporary = mkdtempSync(
    join(tmpdir(), manifest.name.split("/")[1] + "-react-peers-"),
  );
  const peers = [
    { react: "18.3.1", types: "18.3.3", domTypes: "18.3.7" },
    { react: "19.3.1", types: "19.3.0", domTypes: "19.3.0" },
  ];
  const compilers = [
    ...new Set(["5.9.3", manifest.devDependencies.typescript]),
  ];
  function pack(directory) {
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
        {
          cwd: directory,
          encoding: "utf8",
          env: {
            ...process.env,
            npm_config_cache: join(temporary, "pack-cache"),
          },
        },
      ),
    );
    if (rehearsalDir) packed.integrity = packForConsumer(temporary, packed);
    return packed;
  }
  try {
    const packed = pack(join(root, "typescript"));
    const declarations = packed.files
      .filter((file) => file.path.endsWith(".d.ts"))
      .map((file) => join("node_modules", manifest.name, file.path));
    assert.ok(
      declarations.length > 0,
      "The packed consumer must check shipped declarations",
    );
    // Keep all registry combinations, then exercise both new archives together.
    const coreName = "@signalsafe/learning-core";
    const core = pack(join(root, "../core/typescript"));
    assert.equal(core.name, coreName);
    assert.equal(
      manifest.dependencies[coreName],
      corePin(core.version, registryCore.version, manifest.version),
      "Core pin mismatch",
    );
    const latest = peers.at(-1);
    for (const peer of [...peers, { ...latest, paired: true }]) {
      for (const compilerVersion of peer.paired ? [compilers.at(-1)] : compilers) {
        const consumer = join(
          temporary,
          peer.paired ? "paired" : `react-${peer.react}-typescript-${compilerVersion}`,
        );
        mkdirSync(consumer);
        const dependencies = {
          ...dependencyVersions,
          [manifest.name]: "file:" + join(temporary, packed.filename),
          react: peer.react,
          "react-dom": peer.react,
          "react-bootstrap": "2.10.10",
        };
        dependencies[coreName] = peer.paired
          ? "file:" + join(temporary, core.filename)
          : registryCore.version;
        writeFileSync(
          join(consumer, "package.json"),
          JSON.stringify({
            private: true,
            overrides: matcherOverride,
            type: "module",
            dependencies,
            devDependencies: {
              "@types/react": peer.types,
              "@types/react-dom": peer.domTypes,
              "@types/node": "24.13.3",
              typescript: compilerVersion,
              "@testing-library/react": "16.3.3",
              jsdom: "31.2.0",
              vitest: "5.1.0",
            },
          }),
        );
        for (const command of [
          [
            "install",
            "--package-lock-only",
            "--ignore-scripts",
            "--strict-peer-deps",
            "--engine-strict",
            "--no-audit",
            "--no-fund",
          ],
          [
            "ci",
            "--ignore-scripts",
            "--strict-peer-deps",
            "--engine-strict",
            "--no-audit",
            "--no-fund",
          ],
          [
            "audit",
            "--package-lock-only",
            "--audit-level=info",
            "--include=dev",
            "--include=optional",
            "--include=peer",
          ],
        ]) {
          if (command[0] === "ci") {
            checkNpmMatcher(JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8")).packages);
          }
          execFileSync(process.execPath, [npmCli, ...command], {
            cwd: consumer,
            stdio: "pipe",
            env: {
              ...process.env,
              npm_config_cache: join(temporary, "consumer-cache"),
            },
          });
        }
        const { packages } = JSON.parse(readFileSync(join(consumer, "package-lock.json"), "utf8"));
        function requireArchive(name, expected) {
          const location = "node_modules/" + name;
          assert.deepEqual(Object.keys(packages).filter(key => key.endsWith(location)), [location]);
          assert.equal(packages[location].integrity, expected.integrity, "Unexpected archive for " + name);
          assert.match(packages[location].resolved, /^file:/);
          return join(consumer, location);
        }
        requireArchive(manifest.name, packed);
        if (peer.paired) {
          const installed = requireArchive(coreName, core);
          const metadata = JSON.parse(readFileSync(join(installed, "package.json"), "utf8"));
          for (const entry of Object.values(metadata.exports)) {
            assert.ok(statSync(join(installed, entry.import)).isFile());
            assert.ok(statSync(join(installed, entry.types)).isFile());
          }
        } else {
          assertRegistryCore(packages);
        }
        const localRequire = createRequire(join(consumer, "package.json"));
        assertInstalledEditorCohort(root, consumer);
        const installedRequire = createRequire(
          join(consumer, "node_modules", manifest.name, "package.json"),
        );
        assert.equal(
          installedRequire.resolve("react"),
          localRequire.resolve("react"),
          "Duplicate React runtime",
        );
        assert.equal(
          createRequire(localRequire.resolve("react-bootstrap")).resolve(
            "react",
          ),
          localRequire.resolve("react"),
        );
        writeFileSync(
          join(consumer, "consumer.test.tsx"),
          readFileSync(join(root, "scripts/fixtures/react-peer-consumer.tsx")),
        );
        writeFileSync(
          join(consumer, "tsconfig.json"),
          JSON.stringify({
            compilerOptions: {
              target: "ES2022",
              module: "NodeNext",
              moduleResolution: "NodeNext",
              strict: true,
              noUncheckedIndexedAccess: true,
              exactOptionalPropertyTypes: true,
              skipLibCheck: false,
              jsx: "react-jsx",
              noEmit: true,
              types: ["node", "react", "react-dom"],
              lib: ["ES2022", "DOM", "DOM.Iterable", "ESNext.Disposable"],
            },
            files: [
              "consumer.test.tsx",
              ...declarations,
              ...(peer.paired ? core.files.filter(file => file.path.endsWith(".d.ts"))
                .map(file => join("node_modules", coreName, file.path)) : []),
            ],
          }),
        );
        writeFileSync(
          join(consumer, "vitest.config.mjs"),
          `export default {
            test: { environment: 'jsdom', include: ['consumer.test.tsx'],
                server: { deps: { inline: [/@signalsafe\\//, '@mdxeditor/editor'] } } },
        };`,
        );
        const compilerRoot = join(consumer, "node_modules/typescript");
        const compiler = JSON.parse(
          readFileSync(join(compilerRoot, "package.json"), "utf8"),
        );
        assert.equal(compiler.name, "typescript");
        assert.equal(compiler.version, compilerVersion);
        assert.equal(typeof compiler.bin.tsc, "string");
        const compilerPath = resolve(compilerRoot, compiler.bin.tsc);
        assert.ok(
          compilerPath.startsWith(compilerRoot + sep),
          "Compiler executable escapes its package",
        );
        // TypeScript 5 checks the entire declaration graph in the Node heap.
        const heap = compilerVersion === "5.9.3" ? ["--max-old-space-size=6656"] : [];
        execFileSync(process.execPath, [...heap, compilerPath, "--noEmit"], {
          cwd: consumer,
          stdio: "inherit",
        });
        checkBuildPaths(consumer);
        execFileSync(
          process.execPath,
          [
            join(consumer, "node_modules/vitest/vitest.mjs"),
            "run",
            "--configLoader",
            "bundle",
            "--no-cache",
            "--silent=false",
          ],
          { cwd: consumer, stdio: "inherit" },
        );
        writeFileSync(
          join(consumer, "bootstrap-provider-consumer.jsx"),
          readFileSync(
            join(root, "scripts/fixtures/bootstrap-provider-consumer.jsx"),
          ),
        );
        writeFileSync(
          join(consumer, "check-bootstrap-provider.mjs"),
          readFileSync(
            join(root, "scripts/fixtures/check-bootstrap-provider.mjs"),
          ),
        );
        checkBuildPaths(consumer);
        execFileSync(
          process.execPath,
          [join(consumer, "check-bootstrap-provider.mjs")],
          {
            cwd: consumer,
            stdio: "inherit",
          },
        );
        console.log(
          `${manifest.name}: ${peer.paired ? "paired Core and" : "registry Core and"} packed React ${peer.react}/TypeScript ${compilerVersion} consumer types, UI and client-bundle provider context passed`,
        );
        rmSync(consumer, { recursive: true });
      }
    }
    if (rehearsalDir) {
      for (const candidate of [core, packed]) {
        const destination = join(rehearsalDir, candidate.filename);
        writeFileSync(destination, readFileSync(join(temporary, candidate.filename)), { flag: "wx" });
        writeFileSync(destination + ".sri", candidate.integrity, { flag: "wx" });
      }
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
if (process.argv[1] && scriptUrl === pathToFileURL(resolve(process.argv[1])).href) {
  checkReactPeers(undefined, undefined, process.env.REHEARSAL_DIR);
}
