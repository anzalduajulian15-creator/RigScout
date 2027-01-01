// One-press repairs. The list is fixed, and each entry runs a tool that ships with Windows.
const { execFile } = require('child_process');
const LIST = {
  files: { name: 'Repair Windows files', about: 'Finds damaged system files and replaces them. Good for crashes and odd errors.', time: '5 to 20 minutes', admin: true, offline: true, ok: 'No damaged Windows files.', fixed: 'Damaged Windows files were repaired. Restart your PC.', left: 'Some files could not be repaired. Run Repair Windows itself next, then this again.' },
  image: { name: 'Repair Windows itself', about: 'Downloads clean copies from Microsoft when Windows files alone cannot be fixed.', time: '10 to 30 minutes', admin: true, offline: false, ok: 'Windows is healthy.', fixed: 'Windows was repaired. Now run Repair Windows files.', left: 'Windows could not repair itself. Windows Update may offer a repair install under Recovery.' },
  drive: { name: 'Check the Windows drive', about: 'Looks for errors in how files are stored. It only reads.', time: '1 to 10 minutes', admin: true, offline: true, ok: 'No errors on your Windows drive.', left: 'The drive has errors. Back up your files, then restart so Windows can fix them.' },
  shaders: { name: 'Clear graphics leftovers', about: 'Deletes saved shader files, a common cause of stutter after a driver update. Games rebuild them, so the first start is slower.', time: 'A few seconds', offline: true, ok: 'There was nothing to clear.', fixed: 'Cleared. The next start of each game takes longer than usual.' },
  sound: { name: 'Restart Windows sound', about: 'For when sound suddenly stops or crackles.', time: 'A few seconds', admin: true, offline: true, fixed: 'Sound was restarted. Reopen your game if it is still silent.' },
  dns: { name: 'Forget old addresses', about: 'For when some sites or games will not connect and others do.', time: 'A few seconds', offline: true, fixed: 'Done. Try connecting again.' },
  devices: { name: 'Look for devices again', about: 'Windows checks every port and sets up what it finds.', time: 'A few seconds', admin: true, offline: true, fixed: 'Every device is set up and reports no fault.', left: 'Windows looked again, and a device still has a problem. Gear, then Devices, shows which one and why.' },
  bluetooth: { name: 'Restart Bluetooth', about: 'Starts the Bluetooth service again. Devices reconnect by themselves.', time: 'A few seconds', admin: true, offline: true, fixed: 'Bluetooth was restarted. Give your device ten seconds.', left: 'Bluetooth did not start. This PC may have none, or its driver is missing.' },
  explorer: { name: 'Restart the desktop', about: 'For a stuck taskbar, Start menu or desktop. Open folders close. Your programs stay open.', time: 'A few seconds', offline: true, fixed: 'The desktop was restarted.' },
  search: { name: 'Restart Windows search', about: 'For when search finds nothing or does not open.', time: 'A few seconds', admin: true, offline: true, fixed: 'Search was restarted. Results return within a few minutes.', left: 'Search did not start. Repair Windows files next.' },
  printer: { name: 'Clear the print queue', about: 'Deletes stuck print jobs and starts printing again.', time: 'A few seconds', admin: true, offline: true, fixed: 'The queue is empty. Print again.' },
  store: { name: 'Reset the Microsoft Store', about: 'Clears the Store\u2019s saved data. Your games and apps stay.', time: 'Half a minute', offline: true, fixed: 'The Store was reset. It may open by itself.', left: 'The Microsoft Store is not on this PC.' },
  update: { name: 'Fix stuck Windows updates', about: 'Sets the update download folder aside, so Windows gets fresh copies.', time: 'A minute', admin: true, offline: true, back: 'The old folder is kept beside the new one.', fixed: 'Done. Open Windows Update and check again.', left: 'Windows is still using the folder. Restart your PC and try once more.' },
  network: { name: 'Reset the network', about: 'Puts Windows network settings back to normal. A VPN app may need to be set up again.', time: 'A minute, then a restart', admin: true, offline: true, back: 'Windows saves a restore point first, if System Protection is on.' },
};
const LEFT = 'It found a problem it could not fix.';
module.exports = function makeRepair({ PS, psArgs, DEMO, send }) {
  let busy = null; const last = {};
  const list = () => ({ busy, list: Object.entries(LIST).map(([id, x]) => ({ id, name: x.name, about: x.about, time: x.time, admin: !!x.admin, offline: x.offline, last: last[id] || null })) });
  function read(id, code) {
    const x = LIST[id]; return code === 0 ? { good: true, text: x.ok || 'Done.' } : code === 10 ? { good: true, text: x.fixed || 'Fixed.' } : code === 11 ? { good: false, text: x.left || LEFT } : code === 12 ? { good: true, restart: true, text: 'Done. Restart your PC to finish.' } : code === 13 ? { good: false, text: 'This one needs the internet, and Microsoft could not be reached.' } : { good: false, text: 'Windows could not finish this. Restart your PC and try once more.' };
  }
  return {
    list, read, LIST,
    async run(id) {
      if (!Object.hasOwn(LIST, id)) throw new Error('Unknown repair'); if (busy) throw new Error(`${LIST[busy.id].name} is still running.`); if (process.platform !== 'win32' && !DEMO) throw new Error('Only available on Windows.');
      busy = { id, at: Date.now() }; send('repair', list());
      const code = await (DEMO ? new Promise((ok) => setTimeout(ok, 900, id === 'network' ? 12 : 0)) : new Promise((ok) => {
        const args = psArgs('repair.ps1', '-Action', id), opt = { windowsHide: true, timeout: 90 * 6e4 };
        if (!LIST[id].admin) return execFile(PS, args, opt, (e) => ok(e ? (typeof e.code === 'number' ? e.code : 20) : 0));
        const q = (s) => `'${String(s).replace(/'/g, "''")}'`, l = args.map((x) => (/\s/.test(x) ? `"${x}"` : x));
        execFile(PS, ['-NoProfile', '-NonInteractive', '-Command', `$ErrorActionPreference='Stop'; try { $p = Start-Process -FilePath ${q(PS)} -ArgumentList ${l.map(q).join(',')} -Verb RunAs -WindowStyle Hidden -Wait -PassThru } catch { exit 99 }; exit $p.ExitCode`], opt, (e) => ok(e ? (typeof e.code === 'number' ? e.code : 20) : 0));
      }));
      busy = null; if (code === 99) { send('repair', list()); throw new Error('Windows did not get your approval, so nothing changed.'); }
      last[id] = { at: Date.now(), ...read(id, code) }; send('repair', list()); return last[id];
    },
  };
};
