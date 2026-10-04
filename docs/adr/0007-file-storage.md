# ADR 0007 — File storage

## Decision

Attachments go through a `StorageDriver` interface (`put/get/delete/exists`, streaming, size-limited).
`LocalDiskStorage` is used for development and single-node deployments. Keys are server-generated
(`<orgId>/<yyyy>/<mm>/<uuid>`) and validated against traversal; user filenames are metadata only.
Uploads are sniffed by magic bytes against an allow-list, served with `Content-Disposition`,
`nosniff` and a sandboxing CSP, and authorized through the content they are attached to.

An S3-compatible driver must implement the same interface (multipart upload for large files,
presigned GETs with short expiry for downloads). `STORAGE_DRIVER=s3` fails fast at startup until
such a driver is installed, rather than failing at first upload.

## Consequences

- Horizontal scaling of the API with local storage requires a shared volume; production
  deployments should use object storage (docs/scaling.md).
