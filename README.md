# Learning

Private verification workspace for [Learning Core](packages/core/docs/README.md) and [Learning React](packages/react/docs/README.md). The import has both [source commits](upstreams.json) as parents. The libraries keep their original names and versions.

| Distribution | Version | Source |
| --- | --- | --- |
| @signalsafe/learning-core | 0.5.0 | [Core TypeScript](packages/core/typescript) |
| signalsafe-learning-core | 0.9.0 | [Core Python](packages/core/python) |
| @signalsafe/learning-react | 0.7.0 | [React](packages/react/typescript) |

## Local verification

Use Node 24 or 26, Yarn 4.19.0 and npm 11.21.2. Run these from the repository root.

```sh
yarn install --immutable --mode=skip-build
yarn dedupe --check
yarn npm audit --all --recursive
npm run audit:dependencies
yarn build:workspaces
yarn workspace @signalsafe/learning-core test
yarn workspace @signalsafe/learning-core coverage:contracts
yarn workspace @signalsafe/learning-react test:coverage
yarn workspace @signalsafe/learning-react showcase:build
```

React uses the local Core workspace. Keep its version in sync with the published dependency. For isolated archive checks restore the reviewed editor fixtures from the imported React parent in a clean checkout using the [CI steps](.github/workflows/ci.yml). The workspace supplies the same missing peer providers as the original npm installs. Remove each version-specific Yarn package extension when the upstream declares the provider and both installed consumer checks pass.

For Python 3.12–3.15, run `uv sync --frozen --group dev --no-build --no-install-project` under packages/core/python. The [Python matrix](.github/workflows/python.yml) checks minimum and latest compatible versions with wheel hashes. Use only a disposable PostgreSQL database for integration tests.

## Release boundary

These workflows verify the packages and the browser showcase. They have no registry publisher or Pages deployment. Release documents inside the imported packages describe their original repositories. Keep new releases paused when retiring the original workflows until publisher grants and release verification have been reviewed separately.

Main uses the protected sonar-verification environment. PRs run without the private reader. The Sonar quality gate and the full inventory are separate checks. Rotate the reader before expiry.
