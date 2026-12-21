# Verified TypeScript 0.5.0 publication

`@signalsafe/learning-core` `0.5.0` is publicly available. The registry artifact
was verified on 2026-12-17 at 09:37:18 UTC against the independently reviewed
candidate; accepted publication alone was not treated as availability.

| Evidence | Identity |
| --- | --- |
| Source | [`0e43f21a838e9066b027b6d377e2ecf0415530e1`](https://github.com/SignalSafeSoftware/learning-core/tree/0e43f21a838e9066b027b6d377e2ecf0415530e1) |
| Immutable tag | `ts-v0.5.0` |
| Trusted publication | [Run 50020202259](https://github.com/SignalSafeSoftware/learning-core/actions/runs/50020202259) |
| Main verification | [Run 50020041065](https://github.com/SignalSafeSoftware/learning-core/actions/runs/50020041065) |
| Actual registry metadata | [npm version 0.5.0](https://registry.npmjs.org/@signalsafe/learning-core/0.5.0) |
| Archive SHA256 | `33a9a90831b80592e35cdea122fa5e397cb4a277fdbc625212c3a78164a123b5` |

The served archive's SHA512, all 72 member contents and file modes match the
reviewed candidate. Its embedded 35-input source manifest matches the tagged
source. All 62 runtime/declaration files match TypeScript 0.4.0; only the source
fingerprint manifest changes for the package version and dependency declaration.

Normal packed/installed consumers passed all 31 public imports, strict declaration
checks with `exactOptionalPropertyTypes` and `skipLibCheck=false`, Page integrity,
and named/custom-hex outcome checks. The actual host TypeScript 6.0.3 and current
7.0.2 cohorts used an 8 GiB Node heap ceiling; strict checks took 25.477/10.497
seconds with measured peak resident memory of 2.69/3.06 GB. The complete owner and
both consumer advisory audits reported zero findings.

Fresh main and tag verification covered both languages and all 99 eligible files
with zero raw uncovered lines/conditions, no active code issues or hotspots.
Three existing Safe dependency records were revalidated; they are not claimed
patched. Publication retained the source policy, complete fresh stored publisher
inventory and normal GitHub OIDC workflow; inventory validation is not a live
registry management query.

Python remains the published `0.9.0`. All 75 runtime/schema files, metadata, lock
and scripts stayed unchanged; this npm release does not republish Python or
rewrite stored content. Earlier receipts and the [dependency preparation](2026-12-17-api040-dependency.md)
remain historical evidence. Host dependency adoption and full application checks
remain separate and pending; existing active tests
must remain unchanged. DeliveryPlus SonarCloud remains excluded.
