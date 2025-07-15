#!/usr/bin/env bash

set -e

# check args
if [ $# -ne 1 ]; then
  echo "Invalid args"
  echo "Usage: ./release.sh <version>"
  echo "Example: ./release.sh 1.0.0"
  exit 1
fi

releaseversion=$1

# validate version
if ! [[ "$releaseversion" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Invalid version '$releaseversion'. Must follow semantic versioning!"
  exit 1
fi

# check current branch
branch=$(git branch --show-current)

if [ $branch != "master" ]; then
  echo "Branch must be master!"
  exit 1
fi

# check for uncommited changes
if [[ -n $(git status --porcelain) ]]; then
  echo "Git repository is dirty!"
  exit 1
fi

echo "Preparing release $releaseversion"

echo "Updating version references"

sed -E -i "s/\"version\":.+,/\"version\": \"$releaseversion\",/g" package.json
sed -E -i "s/const METADATA_APP_VERSION.+/const METADATA_APP_VERSION = \"$releaseversion\";/g" src/metadata.ts

echo "Updating changelog"

sed -i "s/## \[Unreleased\]/## [v$releaseversion] - $(date '+%Y-%m-%d')/g" CHANGELOG.md

read -p "Review changed files. Press any key to continue..." -n1 -s

git add -A
git commit -m "release $releaseversion"
git tag "v$releaseversion" -a -m "release $releaseversion"
git push
git push origin "v$releaseversion"

echo "Release $releaseversion published"