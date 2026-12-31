# Security

## Reporting a problem
Please do not post the details publicly. Open an [issue](https://github.com/anzalduajulian15-creator/RigScout/issues) that says only that you found a security problem, and a maintainer will arrange a private way to talk.

Only the newest version gets fixes.

## How RigScout protects itself
| Risk | What is done |
|---|---|
| Malware swapping the app's files, then waiting for administrator rights | Installs into Program Files, which ordinary programs cannot change. The app checks its own code and will not start if it was altered |
| Another program driving RigScout or using it to run scripts | Debugging ports, Node mode and NODE_OPTIONS are switched off in the installed app |
| Fake Windows modules or temp files hijacking the scan | Scripts load modules only from Windows folders, and compile in a locked folder when running as administrator |
| Harmful text in game names, deal posts or part names | Everything is shown as plain text under a strict content policy. Nothing from the web can run as code |
| Harmful links in deal posts | Links open only for a short list of known sites, over HTTPS |
| Broken or oversized replies from websites | Replies are size-limited and parsed in linear time |
| The window asking for more than it should | The window has no direct system access. It can request a fixed list of actions, and each one is checked again |
| A planted game entry that starts something else | Start commands are rebuilt from checked pieces, network locations are refused, and games never inherit administrator rights from RigScout |
| Someone reading your screen or saved files | Your internet address is shortened before it is shown, your Steam login name is never kept, and keys are encrypted by Windows |
| A tampered download | Each release has a SHA-256 checksum and a signed record of the exact code and build it came from. Check it with `gh attestation verify RigScout-Setup.exe --repo anzalduajulian15-creator/RigScout` |

The build attacks a real installed copy with most of these on every change. See `test/installed.ps1` and `test/windows.ps1`.

## What it cannot protect against
No program is unhackable. RigScout cannot defend a PC that already has malware running as administrator, and a flaw in Windows, Electron or the sensor library could affect it. The installer is not code-signed yet, so download it only from this repository. Run RigScout as administrator only when you want processor temperature.
