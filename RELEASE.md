# Release Checklist

## Preflight

- Use Node.js 20.9 or newer. With nvm, run `nvm use` from the project root.
- Run `npm run release:check`.
- Start the app with `npm start`.
- Verify the controller at `http://localhost:8321/`.
- Verify the projector at `http://localhost:8321/projector`.
- Test a remote phone controller on the same network.
- Test PIN unlock, PIN refresh, and blocked device handling.
- Test projector open, fullscreen, reload, and focus controls.
- Quit and relaunch the app to confirm saved settings load correctly.

## Build

- macOS Apple Silicon beta: `npm run release:mac`.
- macOS universal: `npm run release:mac:universal`.
- Windows x64: `npm run release:win`.

## Publishing

1. Set the new version: `npm version 1.2.1 --no-git-tag-version`, then commit.
2. Tag it without a `v` and push the tag: `git tag 1.2.1 && git push origin 1.2.1`.
3. The Release workflow builds macOS and Windows into a draft GitHub release.
4. Test the draft's installers, then click **Publish release**. Installed apps find it within 4 hours, or on next launch.

Upload every file the workflow produces; the app reads `latest.yml` and `latest-mac.yml`. To pull a bad release, publish a higher version.

## Updates

- Windows installer (`-setup.exe`): downloads while the timer is idle, installs on "Restart to update" or on quitting.
- macOS and Windows portable: shows a banner with a download link. macOS self-update needs a Developer ID signature.
- To try the banner without a build: serve a folder holding a `latest-mac.yml` (or `latest.yml`) with a higher version, then `DTE_UPDATE_FEED_URL=http://localhost:8400 npm start`.

## Signing

- macOS distribution should use an Apple Developer ID certificate and notarization.
- Windows distribution should use an Authenticode code signing certificate.
- Unsigned builds are acceptable for private beta, but users will see operating system warnings.

## Release Notes

- Include version, date, supported platforms, known limitations, and install instructions.
- Keep the legacy HTML controller available until the Next controller has completed production soak testing.
