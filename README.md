# Al-Mudir Releases

This repository contains **public release metadata and signed Windows installers only**.

- The application source code remains in the private repository: https://github.com/Abdulbasit-a/AlMudir
- Release assets are published as GitHub Releases.
- `latest.json` is the signed update manifest consumed by Al-Mudir.
- Every installer is verified against both an Ed25519 signature and its SHA-256 digest before installation.

## Security rules

Never publish application source, customer databases, backups, licence private keys, or the update-signing private key here.

The update-signing private key must be generated and kept offline by the publisher. Only the public verification key is embedded in the application.

The repository is intentionally empty of release assets until the signing key and the first tested installer are ready.
