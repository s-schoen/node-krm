# Releasing a new Version

To Release a new version, the following steps are required:

1. Increase version numbers
    - `package.json`
    - `src/metadata.ts`
2. Update Changelog (`CHANGELOG.md`)
    - Change the `Unreleased` section to version number and date, e.g. `[1.0.0] - 2025-01-01`
    - Add a new `Unreleased` section on top
3. Commit changes and tag commit

   ``` shell
   releaseversion="1.0.0"
   git add -A
   git commit -m "release $releaseversion"
   git tag "v$releaseversion" -a -m "release $releaseversion"
   git push
   git push origin "v$releaseversion"
   ```

Alternatively, use the `release.sh` script to perform these steps automatically:

```shell
./release.sh <version>

# example:
./release.sh 1.0.0
```