# RigWingman

**[Visit the website](https://rigwingman.com/)**

A free Windows app that scans your gaming PC and explains it in plain English: what is inside, how healthy it is, what is holding it back, and what is worth buying.

**[Download the newest installer](https://github.com/anzalduajulian15-creator/RigScout/releases/latest)** (Windows 10 or 11, 64-bit)

Windows may warn about an unknown publisher because the installer is not code-signed. Choose **More info**, then **Run anyway**. If you would rather not, you can build it yourself from this code.

![The overview page showing a sample PC](docs/overview.png)

## What it does

| Page | What you get |
|---|---|
| Overview | A realistic liquid-cooled PC showing your live readings, with the status of every part, a list of things to fix, and your bottleneck |
| Library | Every installed game from Steam, Xbox, Epic, GOG, Ubisoft, EA, Battle.net and Riot, with its own background, a Play button, the best settings for your PC, your results and saved sessions, plus a gamer card to share |
| Top games | The most played games on Steam, live, and the lists PlayStation, Xbox and Nintendo publish. Opens on the platform you play most |
| Mods | Switch Minecraft mods on and off, find and update them on Modrinth, and back up your worlds. For Lethal Company, Valheim, Risk of Rain 2 and more, add mods from Thunderstore with everything they need, and play without them with one switch. Links to the right places for other games |
| Clips | Recordings that Windows, NVIDIA and AMD saved, in one place to watch, copy or delete |
| Friends | Steam and Xbox friends in one list: who is online, what they are playing and on what |
| News | Headlines for each platform, opened on the site that wrote them |
| Achievements | A set of 37 for every game you play, on any store, plus 198 more. Live rarity from Steam, 500 levels, and more than 200 avatars to collect |
| Discord | Link your account, talk to friends there with one press, and show what you play |
| Community | Optional: a profile, a chat keyboard you set up yourself, 40 emotes, channels, a leaderboard, and private messages only the two of you can read. You must be 13 or older |
| Security | Virus scans using the Microsoft Defender engine built into Windows, a check of your protection, a look at programs that start by themselves, and a list of every address RigWingman contacted |
| Performance | Performance, Balanced and Economy modes, and a small overclock for NVIDIA cards (beta) |
| Fans | Quiet, balanced, cool, one speed or your own curve for each fan (beta). Never below 30%, and full speed when a part is hot |
| Fix it | Say what is wrong in your own words and get fixes in order, even without internet. Also step-by-step help for every problem found, plus a helper for nine common complaints, an explanation of why a game crashed, seven one-press Windows repairs, a check of whether Steam, Epic or Discord is down, and a way to ask a person |
| Temps | Your real frame rate, average and slowest 1% in any game, live temperatures, load and fans, a week of history, every raw sensor, and a recorder that finds the limit while you play |
| Internet | A verdict on whether your connection is good enough for gaming, what is causing lag, and your ping to game regions around the world |
| VPN | Turn Cloudflare WARP or a VPN saved in Windows on and off, with live stats and a verdict on gaming with it on |
| Can I run it | 36 popular games, your installed Steam games, any game on Steam, and games you add yourself |
| Upgrades | An answer for every part inside your PC: keep it, fix it for free, or buy, and why |
| Ask Wingman | A conversation about your PC, offline. Answers come from your scan and from 850 checked answers. An optional AI model that runs only on your PC answers the rest, and its words are marked |
| What fits | Every graphics card, processor, memory kit, drive and power supply that works with your PC, sorted by price, speed or value, plus every pair worth buying and a before-and-after picture |
| Updates | RigWingman, Windows, drivers and your programs in one place, and a check of every camera and microphone |
| Game saves | Copies of the saves of 48 games in a folder or cloud drive you choose |
| Trophies and prizes | 30 trophies for each of 221 games, coins, a prize shop and monthly goals. Coins cannot be bought |
| My platforms | A page of your own for Steam, Xbox, PlayStation, Nintendo and more |
| Learn | 18 lessons in Python, a guide to Linux with a practice terminal, and what Tor and a VPN really do |
| Planner | Try any graphics card, processor or memory size and see what changes before you pay |
| Deals | Recent PC part sales, plus a price watch that notifies you |
| Tune-up | Startup apps, power plan, temporary files, and shortcuts to 14 Windows tools |
| Speed test | Processor, graphics and drive scores to compare before and after a change |
| Your size | Pick Everything, Games and my PC, or Just my PC, or switch single sections off. What is off does nothing in the background, and RigWingman measures its own memory and processor use for you |
| Settings | Five themes, 60 backgrounds, a designer for your own, plus 12 dark ones for adults, shading, corners and text size, Celsius or Fahrenheit, heat alerts, an in-game overlay (Ctrl+Shift+F10), running in the background, and your own backgrounds |
| Community | 31 communities, a question of the day, videos and shorts from YouTube and Twitch, private locked messages, profiles with 157 avatars, and streams straight to friends |
| TV mode | Plug in a TV and RigWingman offers to fill it, sets the screen for your game and puts it back after. Works with a controller, with a keyboard on screen |

![The library with a gamer card and a panel for each store](docs/library.png)

![A game's page with its background, Play button and results](docs/game.png)

![The achievements page with a level and a set for each game](docs/achievements.png)

![Avatars on the profile page](docs/avatars.png)

![The community home with a daily question and new videos](docs/community.png)

![Live frame rate above temperatures](docs/live.png)

![Fans with a curve you draw yourself](docs/fans.png)

![Minecraft mods with switches and a search](docs/mods.png)

![Every part marked keep it, free fix or worth buying](docs/parts.png)

![The planner comparing a sample PC with a new graphics card](docs/planner.png)

![Games shown as cards with the settings to use](docs/games.png)

## Good to know

- **Your real frame rate** comes from Intel's PresentMon, which reads reports Windows already makes. Windows asks once for permission to share them.
- **Can I run it shows estimates** based on benchmark averages and each game's recommended specs. Scores for older parts are approximate.
- **Processor temperature** needs the free [PawnIO](https://pawnio.eu) driver and running RigWingman as administrator. Everything else works without either.
- **Power supply and case size** cannot be read by Windows, so check those by hand before buying a graphics card.
- **RigWingman is not an antivirus.** It runs scans with Microsoft Defender, which is part of Windows, and explains the results. If you use another antivirus, scan from its own app.
- **Overclocking is a beta.** It can crash games and may affect your warranty. It uses NVIDIA's own library, stays inside the limits set by the card's maker, and is never on unless you turn it on.
- **The VPN is not RigWingman's own.** Cloudflare WARP is a separate free program that you install yourself, with its own terms. It cannot make you appear in another country.
- **Changes to your PC** happen only when you press a button for them on the Tune-up or Settings page.

## Security

Every build is installed on real Windows and attacked before release. [SECURITY.md](SECURITY.md) explains the protections, their limits, and how to report a problem.

## Privacy

RigWingman has no ads or tracking, and your hardware details stay on your PC. An account is optional and only needed for the community. Friend streams go straight from one PC to the other. [COMMUNITY.md](COMMUNITY.md) lists what it stores and for how long. It connects to Steam (game requirements and prices), Tom's Hardware and Slickdeals (deal posts), GitHub (new versions and the support link), and Best Buy only if you add your own key. Your game list, sessions and Steam details are read from files on your PC and stay there. To find pictures and requirements, RigWingman looks up the names of your games on Steam. Your Steam level comes from your public Steam card. While the Friends page is open, RigWingman asks Steam and Xbox which of your friends are online. It keeps their names and when they were last online on this PC, and never what they played. If you sign in to Xbox, you do it on Microsoft's own page. RigWingman keeps an encrypted pass that can read your profile and achievements, never your password. If you add an xbl.io key, it is stored encrypted and sent only to xbl.io, an independent site. News comes from the public feeds of Steam, Xbox Wire, PlayStation Blog, Nintendo Life, Epic Games and gaming sites. Achievement rarity is asked from Steam for the games you play, and missing pictures for GOG games from GOG. The VPN page asks Cloudflare which address and country websites see, and checks your ping against Amazon data centers. The internet test runs only when you press the button. It contacts Cloudflare for speed and Amazon data centers for ping, and both see your internet address, as with any website. The live ping, used by the Internet page, the overlay and recordings, contacts Cloudflare once a second.

## Build it yourself

Install [Node.js](https://nodejs.org) 22 or newer, then:

    npm install
    npm start          # scans this PC (Windows)
    npm run demo       # shows a sample PC, works on any system
    npm test
    npm run dist       # builds dist/RigWingman-Setup.exe

| Folder | What it holds |
|---|---|
| native/ | PowerShell scripts that read hardware and sensors, and the Tune-up actions |
| src/data/ | Part scores, recommended parts and built-in games. Edit these to add parts or refresh prices |
| src/lib/ | Name matching, health checks, bottleneck, games, upgrades, planner, deals |
| src/ui/ | The interface |
| art/ | The Blender script that draws the PC picture. Run `pip install bpy`, then `python art/rig.py` |

Found a part it does not recognise, or a wrong estimate? [Open an issue](https://github.com/anzalduajulian15-creator/RigScout/issues) with the part's name from the My parts page.

## License

RigWingman is free to use. Copyright (c) 2026 Julian Anzaldua, all rights reserved. The code is public so anyone can check that it is safe, but it may not be copied into other products, sold or republished. See [LICENSE.txt](LICENSE.txt). Versions before 6.0 stay under the MIT License. Parts made by others are listed in [THIRD-PARTY.md](THIRD-PARTY.md).

## Support RigWingman

RigWingman is free and has no ads. If it helped you, you can [chip in on Ko-fi](https://ko-fi.com/juliananzaldua), star this page, or tell a friend.
