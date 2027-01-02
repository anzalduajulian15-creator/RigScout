# Security

## Reporting a problem
Please do not post the details publicly. Open an [issue](https://github.com/anzalduajulian15-creator/RigScout/issues) that says only that you found a security problem, and a maintainer will arrange a private way to talk.

Only the newest version gets fixes.

## How RigWingman protects itself
| Risk | What is done |
|---|---|
| Malware swapping the app's files, then waiting for administrator rights | Always installs into Program Files, which ordinary programs cannot change, and moves older copies there. The app checks its own code and will not start if it was altered |
| Another program driving RigWingman or using it to run scripts | Debugging ports, Node mode and NODE_OPTIONS are switched off in the installed app |
| Malware changing where Windows is said to be, or putting a fake winget in the way | The Windows folder is taken from Windows itself and never from a setting, and as administrator only the protected copy of winget is used |
| Links and programs getting administrator rights from RigWingman | As administrator, everything it opens goes through the Explorer that is already running, which has ordinary rights |
| Fake Windows modules or temp files hijacking the scan | Scripts load modules only from Windows folders, and compile in a locked folder when running as administrator |
| Harmful text in game names, deal posts or part names | Everything is shown as plain text under a strict content policy. Nothing from the web can run as code |
| Harmful links in deal posts | Links open only for a short list of known sites, over HTTPS |
| Broken or oversized replies from websites | Replies are size-limited and parsed in linear time |
| The window asking for more than it should | The window has no direct system access. It can request a fixed list of actions, and each one is checked again |
| RigWingman itself weakening your PC | It never turns a protection off. The Security page can scan, update and remove threats, and opens Windows' own settings for the rest |
| A swapped frame rate tool | RigWingman checks PresentMon's fingerprint each time it opens and refuses a changed file. It reads reports Windows already makes and never opens or changes a game |
| Repairs doing more than they say | Fourteen fixed repairs, each using only tools that ship with Windows. The fixer can only choose from that list, and advice read from the internet is plain text that cannot start anything. Windows asks for your approval when one needs it |
| Fan control letting a part overheat | The safety rules live in the script that runs the fans, not in the window: a 30% floor, full speed at 85°C, connectors marked as a pump left out. If a temperature cannot be read, or RigWingman closes or crashes, the PC takes its fans back |
| A harmful mod | Minecraft mods come only from Modrinth's own address and must match the SHA-512 fingerprint Modrinth lists. Mods for co-op games come only from Thunderstore's own addresses, and every zip file is opened by a strict reader first: no programs, no paths out of the folder, no links, and a limit on how far it may grow. Microsoft Defender scans each file before it is moved into the game |
| A picture that tries to give Wingman orders | Words in a picture are only ever a question. They cannot start anything. The picture must be a plain PNG of a sane size, is read by Windows on your PC, and is deleted right after |
| An AI that makes things up | Checked answers come first. Blue screen and error codes are looked up in a list and never guessed. When he is not sure he says so. Everything the optional AI model writes is checked before you see it and is marked |
| Someone using your PC through your profile | Off until you switch it on. The website can ask for four fixed things only: lock, sleep, save games and scan. Each needs a switch of its own, runs out after two minutes and is listed under What changed |
| Not knowing where your data goes | The Security page lists every address RigWingman contacted since it opened, and why |
| A planted game entry that starts something else | Start commands are rebuilt from checked pieces, network locations are refused, and games never inherit administrator rights from RigWingman |
| Someone reading your screen or saved files | Your internet address is shortened before it is shown, your Steam login name is never kept, and keys are encrypted by Windows |
| Stolen community passwords | There are none. You sign in with a code sent to your email, and the sign-in is stored encrypted by Windows |
| Someone reading private messages | They are encrypted on your PC (X25519 and AES-256-GCM). The server only holds locked text. RigWingman warns you before sending if a friend's key changes, and **Check key** lets you compare numbers |
| Players reading or changing each other's data | The database refuses every direct change. A short list of checked actions is the only way in, each with limits on speed and size. The rules are public in `server/` |
| Someone claiming another person's Discord | Discord itself confirms who you are on its own page. RigWingman checks that answer on its server and then forgets the sign-in |
| Fake supporter payments | Payment notes are accepted only with Ko-fi's secret, and each one counts once |
| Giving away a recovery code | Messages that contain one are refused, in channels and in private |
| Private messages on a stream | An option turns the window black in screenshots and recordings while Messages is open. Messages can also disappear by themselves |
| Harmful chat | Messages are plain text, only links to known gaming sites are accepted, only friends can message you, and anyone can be blocked or reported |
| The website being copied into another page, or made to run someone else's code | rigwingman.com refuses to be framed, runs only its own scripts, and never builds a page from text. Sign-ins last an hour and are renewed with a code that works once |
| Reading someone else's complaint | Only its owner and the team can open a ticket. Everyone else is told it does not exist |
| A tampered download | Each release has a SHA-256 checksum and a signed record of the exact code and build it came from. Check it with `gh attestation verify RigWingman-Setup.exe --repo anzalduajulian15-creator/RigScout` |

The build attacks a real installed copy with most of these on every change. See `test/installed.ps1` and `test/windows.ps1`. `test/attack.js` hits everything the window can ask for with hostile input, and `server/test/attack.sql` calls every server function as a stranger and as another member.

## What it cannot protect against
No program is unhackable. Private messages are safe from the server, but not from someone using your PC or from the person you are writing to. The server can see who writes to whom and when. RigWingman's encryption uses standard methods, but no outside expert has reviewed it. Achievements are reported by each player's PC, so a determined cheater could fake them.

RigWingman cannot defend a PC that already has malware running as administrator, and a flaw in Windows, Electron or the sensor library could affect it. The installer is not code-signed yet, so download it only from this repository. Run RigWingman as administrator only when you want processor temperature.

## Microphone and devices
RigWingman's window may not use the microphone, camera, location or notifications. The one exception is the microphone, only while its test is running. The sound is measured on your PC, never saved, and never sent. The camera is always refused.

The list of Bluetooth devices stays on your PC. Device addresses are turned into a fingerprint before the list is made, so they are never stored. You can clear the history or stop keeping track on the Devices page.

"Find out why" reaches Cloudflare, Google, Quad9 and Microsoft's connection test to see which part of your connection works. It never reads your Wi-Fi name or password.
