// Nobody may show this page inside theirs, where clicks could be stolen.
if (self !== top) { document.documentElement.replaceChildren(); try { top.location = self.location.href; } catch { /* the page stays empty */ } throw new Error('framed'); }
// Accounts live on rigwingman.com, which sends protections that the old address cannot.
if (location.hostname.endsWith('.github.io')) { location.replace('https://rigwingman.com/account.html' + location.hash); throw new Error('moved'); }
