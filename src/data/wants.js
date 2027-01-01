// What people want to do, in their own words, and the page that does it. Turned into numbers by tools/meaning.js.
const T = `fit|what graphics card fits my pc;which processor works with my motherboard;show me every gpu i can buy;cheapest upgrade that fits;best combination of cpu and graphics card;what ram is compatible with my computer;most powerful card i can put in my pc
upgrades|what should i upgrade first;is it time for a new graphics card;what part is holding me back;should i buy more ram;do i need a new pc
planner|what if i had a better graphics card;compare my pc with a new part;how much faster would my pc be
parts|what is inside my computer;what graphics card do i have;show my pc specs;how much memory do i have
overview|is my pc healthy;show me the status of my computer;how good is my pc
updates|update my drivers;install windows updates;get the newest version of rigwingman;update all my programs;my camera driver is old;is there a new update
saves|back up my game saves;save my progress to the cloud;get my old save back;copy my saves to another pc;i do not want to lose my world
quests|show my game trophies;what trophies can i get in this game;game challenges
prizes|spend my coins;what can i buy with coins;monthly goals;get new stickers;win a background
journey|see my achievements;what level am i;how do i level up;unlock new avatars
library|show all my games;start a game;play something from steam;see how many hours i played;my installed games
homes|my steam page;add my nintendo friend code;show my playstation games;connect my xbox
charts|what are the most popular games right now;top games on playstation;what is everyone playing
mods|add mods to minecraft;install a mod;share my mods with a friend;update my mods;get shaders
games|can my pc run this game;will this game work on my computer;check game requirements;can i play it on high settings
clips|find my recordings;share a clip of my game;watch my gameplay videos;record the last 30 seconds
friends|who is online;add a friend;see what my friends are playing;find my friends
chat|talk to other players;join a community;chat with people
dms|send a private message;read my messages;message my friend
videos|watch gaming videos;share a youtube video;see what others are streaming
news|what is new in gaming;read game news;latest news about playstation
me|change my avatar;edit my profile;change my username;sign in to my account;delete my account
help|talk to a person;send a complaint;report a bug;i need support;ask for help from the team
disc|connect discord;link my discord account
pads|test my controller;change my controller buttons;my stick has drift;set up my ps5 controller;make my controller better for shooters
kit|test my microphone;check my keyboard keys;test my headset;check my mouse speed
devices|see what is plugged in;check my bluetooth devices;battery of my headset
temps|see my frame rate;how hot is my graphics card;show my fps in games;check temperatures
fans|make my fans quiet;control fan speed;cool my pc better;set a fan curve
power|make my pc faster;performance mode;save battery;overclock my graphics card
net|test my internet speed;check my ping;make my wifi better;set up my wifi;how do i configure my router
vpn|hide my ip address;turn on a vpn;play on another region
tor|use tor;browse without being tracked;what is the dark web browser;stay anonymous online
guard|scan for viruses;is my pc safe;did i get hacked;check for malware
tune|clean up my disk;stop apps from starting with windows;free up space;delete temporary files
speed|benchmark my pc;test how fast my computer is;get a score for my pc
deals|find cheap pc parts;sales on graphics cards;tell me when the price drops
code|i want to learn to code;teach me python;make my own game;start programming
linux|i want to try linux;how do i install ubuntu;learn the terminal;switch from windows to linux;what is linux
settings|change the colors of the app;change my background;make the text bigger;turn on dark mode;run rigwingman at startup;change the theme`;
module.exports = Object.fromEntries(T.split('\n').map((l) => { const i = l.indexOf('|'); return [l.slice(0, i), l.slice(i + 1).split(';')]; }));
