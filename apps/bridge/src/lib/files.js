import fs from 'node:fs';
import path from 'node:path';
import chokidar from 'chokidar';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function removeFile(file) {
  fs.rmSync(file, { force: true });
}

// Watches a folder for one file name. Polling, because the game rewrites these files in
// place and native file events miss that on some systems.
export function watchForFile(dir, fileName, onChange) {
  const handler = (file) => { if (path.basename(file) === fileName) onChange(); };
  const watcher = chokidar.watch(dir, { ignoreInitial: true, usePolling: true, interval: 2000 });
  watcher.on('add', handler).on('change', handler);
  return () => watcher.close();
}
