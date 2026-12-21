# More info

Notes for the repository owner. For installing, building and troubleshooting, see the main [README](README.md).

## Releasing a new version (repo owner)

Releases are fully automated by GitHub Actions ([`.github/workflows/build.yml`](.github/workflows/build.yml)).

**One-time setup** (already done for `v1.0.0`; kept here for reference, e.g. for a fork):

```bash
gh repo create xXSalamanderXx/du-limiter --public --source=. --push   # or create it on github.com and `git push -u origin main`
git tag v1.0.0 && git push origin v1.0.0                               # publishes the v1.0.0 release
```

**Every release after that:**

1. Write what changed under `## [Unreleased]` in [`CHANGELOG.md`](CHANGELOG.md) (use the sections already
   there as a template: ✨ Highlights, 🆕 New, 🎨 Improved, 🐞 Fixed, 📝 Notes) and commit it.
2. From a clean `main` branch, run **one** command:

```bash
npm run release:patch   # 1.0.0 → 1.0.1  (bug fixes)
npm run release:minor   # 1.0.0 → 1.1.0  (new features)
npm run release:major   # 1.0.0 → 2.0.0  (big/breaking changes)
```

The command:

1. runs a quick syntax check and stops if the `Unreleased` changelog section is empty,
2. renames `Unreleased` in `CHANGELOG.md` to the new version and today's date,
3. bumps the version in `package.json` and `package-lock.json` (the app's About/Settings screens read it from there),
4. commits `Release vX.Y.Z` and creates the tag `vX.Y.Z`,
5. pushes the commit and tag to GitHub.

GitHub Actions then builds the AppImage and publishes a **GitHub Release** with the AppImage attached
and that version's `CHANGELOG.md` section as the release notes (plus a *Full Changelog* link). Watch it under the repo's **Actions** tab; it takes a few minutes.

Other things the pipeline does:

- Every push to `main` and every pull request is built too. The AppImage is attached to the workflow
  run as a downloadable artifact, so you can test a build without releasing it.
- If a tag doesn't match the version in `package.json`, the release fails instead of publishing a
  wrongly numbered build.
- You can also start a build by hand: **Actions → Build & Release → Run workflow**.
