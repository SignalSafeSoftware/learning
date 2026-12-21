# Showcase JSON editor

The gallery uses JSONEditor 9.10.0 in its minimalist distribution. The stylesheet, icon sprite and LICENSE come from the same upstream release. The full distribution embeds Ajv and uri-js.

Run `yarn showcase:assets` before starting Vite directly. The normal gallery build prepares these files automatically. First use requires `/usr/bin/curl`, `/usr/bin/tar` and access to the npm registry. The build verifies the archive and extracted script, then checks the local script on every reuse. Delete a damaged generated script and rerun the command to restore it.

Ace comes from the locked ace-builds development dependency. Load Ace, JSON mode, language tools and search before JSONEditor. Keep the worker and Ace license beside ace.js. The finished JSON editor loads all of its assets locally.
