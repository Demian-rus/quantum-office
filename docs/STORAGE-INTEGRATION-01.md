# STORAGE-INTEGRATION-01

Accepted baseline: af8c33b15c441b5c64d32c8f9056aed7ae0a93f3. Storage Scale 01B closed by architect. Scope: explicit integration build targets only; no installer, release, version change, merge, or owner database access.

## Native transition protocol

Production identity remains `com.quantumoffice.desktop` and original app_data_dir. Integration feature is mutually exclusive with Storage Trial. Before creating the WebView, take a process-lifetime exclusive owner lock and acquire SQLite exclusive locking mode on the source. Check SQLite integrity and foreign keys, estimate space for protective copy, rebuild and WAL (4× allocated pages + reserve). Journal in independent FULL-synchronous SQLite; record start before copying; VACUUM INTO a unique file, sync and independently verify full source table fingerprint and physical SHA-256; record prepared. Keep original IDs, numbering, metadata, assets, history and draft envelopes byte-for-byte; schema DDL, semantic validation and derived catalogue inside one transaction. Reopen, revalidate and mark completed. Interrupted precommit retries use the verified protection if source unchanged; interrupted committed v4 must match the prepared fingerprint before activation. Never downgrade. Preserve old inline draft envelopes; subsequent writes use compact format. No automatically replacing a corrupt database. Backup is retained at migration-v4/source-*.sqlite3, outside ordinary archive snapshot discovery. Restore a verified copy to a separate disposable directory for validation, not over live data. The old executable predates the new owner lock: SQLite exclusive mode fences its connections during migration; deployment must close old processes and prohibit launching the old executable after transition. Full deployment and rollback policy is a separate acceptance gate.

## Browser transition

Pending implementation and real browser/Windows CI. Do not deploy yet.
