// Launch options people copy from the web for games on Linux and the Steam Deck. Meanings follow the notes that ship with Proton and gamescope.
// Anything that is not in this list is not guessed at.
module.exports = {
  env: {
    PROTON_USE_WINED3D: 'It makes the game draw with OpenGL instead of Vulkan. It can help an old graphics card that has no good Vulkan driver. On anything newer it is usually slower.',
    PROTON_NO_ESYNC: 'It switches off one of the ways Proton keeps the threads of a game in step. Try it if a game hangs or freezes at the start. It can cost some speed.',
    PROTON_NO_FSYNC: 'It switches off the newer of the two ways Proton keeps the threads of a game in step. Try it if a game hangs or freezes. It can cost some speed.',
    PROTON_NO_D3D11: 'It hides DirectX 11 from the game, for games that can fall back to DirectX 9 and run better there.',
    PROTON_NO_D3D10: 'It hides DirectX 10 from the game, for games that can fall back to DirectX 9 and run better there.',
    PROTON_LOG: 'It writes a log file into your home folder, named steam- and the number of the game. It does not fix anything, it only helps to find out why a game fails.',
    PROTON_LOG_DIR: 'It sets the folder where Proton writes its log files.',
  },
  // gamescope: what one letter does. Capital and small letters are different things.
  scope: {
    W: 'the width of the window or screen it shows', H: 'the height of the window or screen it shows', w: 'the width the game itself runs at', h: 'the height the game itself runs at', r: 'a limit for the frames per second', o: 'a limit for the frames per second while the game is in the background',
    f: 'full screen', b: 'a window without a border', F: 'the filter that makes a small picture bigger, such as fsr or nis', S: 'how the picture is fitted, such as integer, fit or stretch', e: 'working together with Steam itself',
  },
};
