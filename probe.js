const { app } = require('electron');
app.whenReady().then(() => {
  let sqlite = 'missing';
  try { const s = require('node:sqlite'); sqlite = typeof s.DatabaseSync === 'function' ? 'ok' : 'no DatabaseSync'; } catch (e) { sqlite = 'err: ' + e.message; }
  console.log('NODE=' + process.versions.node + ' ELECTRON=' + process.versions.electron + ' SQLITE=' + sqlite);
  app.quit();
});
