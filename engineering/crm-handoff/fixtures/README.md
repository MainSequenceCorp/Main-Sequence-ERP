# Synthetic fixtures

`index.json` declares schema-positive and schema-negative cases. Two schema-valid portable files deliberately contain semantic errors: a dangling reference and a duplicate source ID. This demonstrates why schema validation is not referential validation.

`portable.valid.json` exercises companies, contacts, tags, pipelines, stages, a decimal-valued deal, contact and deal notes, and a task. Its very large source ID remains a string. The source user is only a mapping reference, not an instruction to create an account.

The Atomic CSV/legacy JSON specimens are adapter-development inputs, not evidence that production import has been implemented. The deal CSV deliberately includes an unmapped stage and fractional amount to test the target's intentional improvements. The legacy JSON uses an integer larger than the JavaScript safe range so the parser must preserve it on the Python side.

Canonical Command Center fixtures are NOT copied here. Resolve them from the pinned SDK manifest with the supplied validator.
