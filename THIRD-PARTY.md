# Third-party software and data
- LibreHardwareMonitorLib 0.9.6 (Mozilla Public License 2.0): https://github.com/LibreHardwareMonitor/LibreHardwareMonitor . Shipped unmodified with its support libraries (HidSharp, DiskInfoToolkit, RAMSPDToolkit, BlackSharp.Core and Microsoft .NET libraries), each under its own license. The full MPL 2.0 text is in native/LibreHardwareMonitor-LICENSE.txt, and the source code is at the link above.
- PresentMon 2.6.1 by Intel (MIT License, in native/PresentMon-LICENSE.txt), shipped unmodified and started only while a game runs: https://github.com/GameTechDev/PresentMon
- Storage and memory prices: typical US street prices reported for December 2026 by Lowpi (SSD) and Newegg and Tom's Hardware (DDR5). Power supply sizes follow the graphics card makers' advice.
- Electron (MIT): https://www.electronjs.org
- Internet speed: measured against Cloudflare's public speed test service. Region ping: connection time to Amazon Web Services addresses. Cloud gaming grades follow NVIDIA's published GeForce NOW needs.
- The PC picture was made for RigWingman with art/rig.py. It shows no real product.
- Oxanium and Barlow fonts (SIL Open Font License 1.1).
- Part scores: Tom's Hardware GPU and CPU hierarchies, October 2026. Part prices: lowest US shop prices reported by Tom's Hardware (October and December 2026), Computing for Geeks, Lowpi and Newegg (December 2026). Older parts are RigWingman estimates.
- Virus scans: Microsoft Defender Antivirus, part of Windows. Overclocking: NVIDIA Management Library, installed with NVIDIA's driver. Neither is included with RigWingman.
- Community server: Supabase, using supabase-js (MIT). Avatars and emotes were made for RigWingman with art/avatars.js and art/emotes.js. The Portraits and Powers avatars, and the covers for games that share no picture, were made for RigWingman with Runway (Seedream 5.0 Pro, an AI image tool) from original descriptions, which Runway's terms let RigWingman use commercially. Standard emoji are drawn by Windows and are not included.
- Discord and Ko-fi are separate services with their own terms. RigWingman is not run or endorsed by either.
- News: public feeds of the sites named beside each headline. RigWingman shows only the headline and a link.
- Achievement rarity: public Steam global achievement figures.
- The website film and its music were made for RigWingman with art/film. It shows the app's own sample PC.
- Service names and colors identify the services. No logos are used.
- Backgrounds were drawn for RigWingman with tools/scenes.js and tools/scenes-nine.js, animated stickers with tools/stickers.js, and the newer avatars with art/nine.js. None shows a real person or a known character. Typing sounds are made by code, not recorded.
- Shared videos play in YouTube's and Twitch's own players, under their terms. Friend streams use Cloudflare's public STUN service to find a direct path. Keyboard lights use the open HID LampArray standard.
- Game pictures: read from Steam's files on your PC or loaded from Steam. None are included with RigWingman. They belong to their publishers.
- VPN: Cloudflare WARP is a separate program by Cloudflare, installed by you under its own terms. Xbox Gamerscore: xbl.io, an independent service not run by Microsoft.
- Top games: Steam's public list of most played games, and the lists published by [PlayStation Blog](https://blog.playstation.com), Xbox and Nintendo. RigWingman shows only the order and the names, with a link to the source.
- Mods: searched and downloaded from [Modrinth](https://modrinth.com) through its public service. Every mod belongs to its author and has its own license. None are included with RigWingman. Minecraft belongs to Mojang and Microsoft, and RigWingman is NOT AN OFFICIAL MINECRAFT PRODUCT. It is not approved by or associated with Mojang or Microsoft.
- Fan control uses LibreHardwareMonitorLib, listed above.
- Game requirements and prices: Steam store. Deals: Tom's Hardware and Slickdeals public RSS feeds.

RigWingman isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. No Riot art or logos are used.

RigWingman is not affiliated with or endorsed by any company named in the app. Product names belong to their owners.

- Updates: Windows Update and winget are parts of Windows. RigWingman starts them and includes neither. Each program updated through winget has its own license.
- Lessons: written for RigWingman, and run by its own small interpreter. Python is a trademark of the Python Software Foundation. Linux is the registered trademark of Linus Torvalds in the U.S. and other countries. Tor is a trademark of The Tor Project. Bazzite, Linux Mint, Ubuntu and Fedora belong to their owners. RigWingman includes none of them and is not endorsed by any of them.
- Trophies and coins are RigWingman's own. They are not made or approved by the makers of the games, and have nothing to do with the achievements of Steam, Xbox or PlayStation.

## Offline databases
- **Error codes** in `src/data/codes.json.gz` come from Microsoft Learn (windows-driver-docs and win32), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were shortened and put in one file.
- **Device names** come from [pci.ids](https://pci-ids.ucw.cz) and [usb.ids](http://www.linux-usb.org/usb-ids.html), used under the 3-clause BSD license.
- **Controller names** come from [SDL_GameControllerDB](https://github.com/mdqinc/SDL_GameControllerDB), zlib license.

## The meaning matcher
The fixer reads what you type with **bge-small-en-v1.5** by the Beijing Academy of Artificial Intelligence (https://huggingface.co/BAAI/bge-small-en-v1.5), made smaller and stored in `src/data/meaning.bin`. It runs on your PC and sends nothing. MIT License, Copyright (c) 2022 staoxiao:

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## The full Wingman brain

The model is not part of RigWingman. If you ask for it, RigWingman downloads **Gemma 4 E4B** or **Gemma 4 E2B** by Google from https://huggingface.co/google and checks it against the fingerprint Google published. Gemma 4 is licensed under the Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0. RigWingman does not change the file.

It runs with **node-llama-cpp** (https://github.com/withcatai/node-llama-cpp), MIT License, Copyright (c) 2023 Gilad S., which contains **llama.cpp** and **ggml** (https://github.com/ggml-org/llama.cpp), MIT License, Copyright (c) 2023-2026 The ggml authors. The MIT License text above applies to both. node-llama-cpp brings small helper libraries under the MIT, ISC, BSD and Blue Oak licenses. Each one keeps its license file inside the app.
