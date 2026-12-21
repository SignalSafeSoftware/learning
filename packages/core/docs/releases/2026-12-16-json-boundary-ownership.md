# JSON boundary ownership release

Target: Python `0.9.0`; TypeScript stays `0.4.0` when unchanged schema generation
is verified. Release order: API Philosophy `0.9.2`, Core Python `0.9.0`, then host
adoption using verified public registry packages.

Remove generic `JsonPath`, `nonfinite_path` and traversal helpers from Core and
use the public `api_philosophy.json_boundary` owner. Preserve Core's defining
domain JSON aliases and `require_json_object` adapter. This is a breaking 0.x
minor release because the former Core utility exports are removed without aliases.
See the [migration and example](../../python/docs/0.9-json-boundary-migration.md).

Core tests retain domain-level overflow, nonfinite, cycle and shared-reference
validation; API Philosophy owns exhaustive generic traversal coverage. Qualification
requires normal registry lock resolution, full Python coverage, strict quality
checks, artifact validation and unchanged TypeScript domain schema bytes. Existing
active tests and demo data remain untouched. Do not scan DeliveryPlus in SonarCloud.
