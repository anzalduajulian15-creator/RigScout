#!/usr/bin/env bash
# Turns the waiting pre-release into the newest version, but only if everything about it is right. Anything odd stops it, and nothing has changed then.
set -euo pipefail
V=$(jq -r .version launch/launch.json); T="v$V"; no() { echo "::error::$1"; exit 1; }
[[ "$V" =~ ^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$ ]] || no "launch.json holds no version."
[ "$(jq -r .version package.json)" = "$V" ] || no "The code says version $(jq -r .version package.json), but the launch is for $V."
R=$(gh release view "$T" --json isDraft,isPrerelease,assets) || no "There is no release $T yet. Make it first, as a pre-release."
[ "$(jq -r .isDraft <<<"$R")" = false ] || no "$T is still a draft."
if [ "$(jq -r .isPrerelease <<<"$R")" = false ]; then echo "$T is out already."; exit 0; fi
S=$(jq -r '[.assets[] | select(.name == "RigWingman-Setup.exe" and .state == "uploaded" and .size > 50000000)] | length' <<<"$R"); [ "$S" = 1 ] || no "$T has no finished installer."
jq -e '.assets[] | select(.name == "SHA256.txt")' <<<"$R" >/dev/null || no "$T has no fingerprint file."
# The file people get must be the file that was tested: its fingerprint has to match the one written next to it.
D=$(mktemp -d); gh release download "$T" -p RigWingman-Setup.exe -p SHA256.txt -D "$D"; (cd "$D" && sha256sum -c SHA256.txt) || no "The installer does not match its fingerprint."
gh attestation verify "$D/RigWingman-Setup.exe" --repo "$GITHUB_REPOSITORY" >/dev/null || no "The installer has no signed record from this project."
gh release edit "$T" --prerelease=false --latest; echo "$T is the newest version now."
