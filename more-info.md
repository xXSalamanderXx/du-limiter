# More info

Notes for the repository owner. For installing, building and troubleshooting, see the main [README](README.md).

## Releasing a new version (repo owner)

Releases are fully automated by GitHub Actions ([`.github/workflows/build.yml`](.github/workflows/build.yml)).

**One-time setup** (already done for `v1.0.0`; kept here for reference, e.g. for a fork):

```bash
gh repo create xXSalamanderXx/du-limiter --public --source=. --push   # or create it on github.com and `git push -u origin main`
git tag v1.0.0 && git push origin v1.0.0                               # publishes the v1.0.0 release
```

**Every release after that:** from a clean `main` branch, run **one** command:

```bash
npm run release:patch   # 1.0.0 → 1.0.1  (bug fixes)
npm run release:minor   # 1.0.0 → 1.1.0  (new features)
npm run release:major   # 1.0.0 → 2.0.0  (big/breaking changes)
```

The command:

1. runs a quick syntax check,
2. bumps the version in `package.json` and `package-lock.json` (the app's About/Settings screens read it from there),
3. commits `Release vX.Y.Z` and creates the tag `vX.Y.Z`,
4. pushes the commit and tag to GitHub.

GitHub Actions then builds the AppImage and publishes a **GitHub Release** with the AppImage attached
and auto-generated release notes. Watch it under the repo's **Actions** tab; it takes a few minutes.

Other things the pipeline does:

- Every push to `main` and every pull request is built too. The AppImage is attached to the workflow
  run as a downloadable artifact, so you can test a build without releasing it.
- If a tag doesn't match the version in `package.json`, the release fails instead of publishing a
  wrongly numbered build.
- You can also start a build by hand: **Actions → Build & Release → Run workflow**.
