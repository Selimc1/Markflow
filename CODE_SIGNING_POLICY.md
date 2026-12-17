# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## What is signed

Only the Windows installers published on
[GitHub Releases](https://github.com/Selimc1/Markflow/releases) are signed:

- `Markflow_<version>_x64-setup.exe` (NSIS installer) and its copy `Markflow-windows-x64-setup.exe`
- `Markflow_<version>_x64_en-US.msi` (MSI installer)

Every signed file is built by the
[release workflow](.github/workflows/release.yml) on GitHub-hosted runners, directly from the
source code of the tagged commit in this repository. Nothing is built or signed on a personal
machine, and no third-party binaries are signed.

## Team roles

| Role | Members |
|---|---|
| Committers and reviewers | [Selimc1](https://github.com/Selimc1) |
| Approvers | [Selimc1](https://github.com/Selimc1) |

Every signing request is approved manually by an approver. All team members use multi-factor
authentication for GitHub and SignPath.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically
requested by the user or the person installing or operating it.

In detail: Markflow has no telemetry, analytics or accounts. It only contacts the network when the
user asks it to:

- **Update checks** — *Settings › Updates › Check for Updates*, or the optional *Check on Startup*
  setting (off by default), downloads `latest.json` and, if the user accepts, the signed update
  from this repository's GitHub Releases.
- **Remote images** — when a document the user opens references an `https://` image, the
  system WebView loads it to display the document.

## Uninstalling

Markflow can be removed like any other application: on Windows via *Settings › Apps › Installed
apps › Markflow › Uninstall*. User settings are stored in the operating system's standard
application config directory (`settings.json`).

## Reporting a problem

If you believe a signed Markflow binary is malicious or was not built from this repository, please
[open an issue](https://github.com/Selimc1/Markflow/issues).
