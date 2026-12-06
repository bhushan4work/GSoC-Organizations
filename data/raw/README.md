# No archive dataset is published

The previously imported annual snapshots have been removed. Do not copy them
back from repository history or another directory project.

The new independent importer writes its candidate and provenance to
`data/official/`, with raw Google responses cached in `.cache/gsoc-official/`.
It does not recreate these withdrawn files. See `docs/official-data-import.md`.
Do not enable the directory until its replacement data, identity matching,
and runtime integration have been reviewed.
