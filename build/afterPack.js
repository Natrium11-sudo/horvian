'use strict';

// Embed the app icon and version metadata into Horvian.exe without Wine.
// electron-builder's default rcedit step needs Wine on Linux; resedit edits the
// PE resources directly, so the same build works on any host.

const fs = require('node:fs');
const path = require('node:path');
const ResEdit = require('resedit');

module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const appInfo = context.packager.appInfo;
  const exePath = path.join(context.appOutDir, `${appInfo.productFilename}.exe`);
  if (!fs.existsSync(exePath)) throw new Error(`Windows executable missing: ${exePath}`);

  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const resources = ResEdit.NtExecutableResource.from(exe);

  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const iconData = iconFile.icons.map((icon) => icon.data);
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(resources.entries);
  if (groups.length) {
    for (const group of groups) {
      ResEdit.Resource.IconGroupEntry.replaceIconsForResource(resources.entries, group.id, group.lang, iconData);
    }
  } else {
    ResEdit.Resource.IconGroupEntry.replaceIconsForResource(resources.entries, 1, 1033, iconData);
  }

  const [major, minor, patch] = String(appInfo.version)
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0);
  const versionInfo =
    ResEdit.Resource.VersionInfo.fromEntries(resources.entries)[0] ||
    ResEdit.Resource.VersionInfo.createEmpty();
  versionInfo.setFileVersion(major, minor, patch, 0);
  versionInfo.setProductVersion(major, minor, patch, 0);
  versionInfo.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      ProductName: 'Horvian',
      FileDescription: 'Horvian - local-first quest and focus tracker',
      CompanyName: 'Natrium11-sudo',
      LegalCopyright: 'Copyright (c) 2026 Natrium11-sudo — CC BY-NC-SA 4.0',
      OriginalFilename: `${appInfo.productFilename}.exe`,
      InternalName: appInfo.productFilename,
    }
  );
  versionInfo.outputToResourceEntries(resources.entries);

  resources.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log(`  • embedded icon and version info  file=${exePath}`);
};
