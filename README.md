# RigScout

**[Visit the website](https://anzalduajulian15-creator.github.io/RigScout/)**

A free Windows app that scans your gaming PC and explains it in plain English: what is inside, how healthy it is, what is holding it back, and what is worth buying.

**[Download the newest installer](https://github.com/anzalduajulian15-creator/RigScout/releases/latest)** (Windows 10 or 11, 64-bit)

Windows may warn about an unknown publisher because the installer is not code-signed. Choose **More info**, then **Run anyway**. If you would rather not, you can build it yourself from this code.

![The overview page showing a sample PC](docs/overview.png)

## What it does

| Page | What you get |
|---|---|
| Overview | A realistic liquid-cooled PC showing your live readings, with the status of every part, a list of things to fix, and your bottleneck |
| Library | Every installed game from Steam, Xbox, Epic, GOG, Ubisoft, EA, Battle.net and Riot, with its own background, a Play button, your results and saved sessions, plus a gamer card to share |
| Fix it | Step-by-step help for every problem found, plus a helper for nine common complaints such as stutter, crashes or a black screen |
| Temps | Live temperatures, load and fans, a week of history, every raw sensor, and a recorder that finds the limit while you play |
| Internet | A verdict on whether your connection is good enough for gaming, what is causing lag, and your ping to game regions around the world |
| VPN | Turn Cloudflare WARP or a VPN saved in Windows on and off, with live stats and a verdict on gaming with it on |
| Can I run it | 34 popular games, your installed Steam games, any game on Steam, and games you add yourself |
| Upgrades | Parts that fit your PC and budget, with the expected gain |
| Planner | Try any graphics card, processor or memory size and see what changes before you pay |
| Deals | Recent PC part sales, plus a price watch that notifies you |
| Tune-up | Startup apps, power plan, temporary files, and shortcuts to 14 Windows tools |
| Speed test | Processor, graphics and drive scores to compare before and after a change |
| Settings | Five themes, Celsius or Fahrenheit, heat alerts, an in-game overlay (Ctrl+Shift+F10), and running in the background |

![The library with a gamer card and a panel for each store](docs/library.png)

![A game's page with its background, Play button and results](docs/game.png)

![The planner comparing a sample PC with a new graphics card](docs/planner.png)

![Games shown as cards with the settings to use](docs/games.png)

## Good to know

- **Frame rates are estimates** based on benchmark averages and each game's recommended specs. Scores for older parts are approximate.
- **Processor temperature** needs the free [PawnIO](https://pawnio.eu) driver and running RigScout as administrator. Everything else works without either.
- **Power supply and case size** cannot be read by Windows, so check those by hand before buying a graphics card.
- **The VPN is not RigScout's own.** Cloudflare WARP is a separate free program that you install yourself, with its own terms. It cannot make you appear in another country.
- **Changes to your PC** happen only when you press a button for them on the Tune-up or Settings page.

## Security

Every build is installed on real Windows and attacked before release. [SECURITY.md](SECURITY.md) explains the protections, their limits, and how to report a problem.

## Privacy

RigScout has no account, ads or tracking, and your hardware details stay on your PC. It connects to Steam (game requirements and prices), Tom's Hardware and Slickdeals (deal posts), GitHub (new versions and the support link), and Best Buy only if you add your own key. Your game list, sessions and Steam details are read from files on your PC and stay there. To find pictures and requirements, RigScout looks up the names of your games on Steam. If you add an xbl.io key, it is stored encrypted and sent only to xbl.io, an independent site. The VPN page asks Cloudflare which address and country websites see, and checks your ping against Amazon data centers. The internet test runs only when you press the button. It contacts Cloudflare for speed and Amazon data centers for ping, and both see your internet address, as with any website. The live ping, used by the Internet page, the overlay and recordings, contacts Cloudflare once a second.

## Build it yourself

Install [Node.js](https://nodejs.org) 22 or newer, then:

    npm install
    npm start          # scans this PC (Windows)
    npm run demo       # shows a sample PC, works on any system
    npm test
    npm run dist       # builds dist/RigScout-Setup.exe

| Folder | What it holds |
|---|---|
| native/ | PowerShell scripts that read hardware and sensors, and the Tune-up actions |
| src/data/ | Part scores, recommended parts and built-in games. Edit these to add parts or refresh prices |
| src/lib/ | Name matching, health checks, bottleneck, games, upgrades, planner, deals |
| src/ui/ | The interface |
| art/ | The Blender script that draws the PC picture. Run `pip install bpy`, then `python art/rig.py` |

Found a part it does not recognise, or a wrong estimate? [Open an issue](https://github.com/anzalduajulian15-creator/RigScout/issues) with the part's name from the My parts page.

## License

[MIT](LICENSE.txt). Third-party software and data are listed in [THIRD-PARTY.md](THIRD-PARTY.md).
