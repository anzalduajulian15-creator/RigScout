// Nobody may show this page inside theirs, where clicks could be stolen.
if (self !== top) { document.documentElement.replaceChildren(); try { top.location = self.location.href; } catch { /* the page stays empty */ } throw new Error('framed'); }
