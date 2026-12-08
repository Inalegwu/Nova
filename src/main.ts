import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, BrowserWindow, net, protocol, screen } from 'electron';
import { createIPCHandler } from 'trpc-electron/main';
import { createContext } from '@/shared/context';
import { appRouter } from '@/shared/routers/_app';
import './workers/executor';
import { pathToFileURL } from 'node:url';
import { Effect, Fiber } from 'effect';
import { libraryRT } from './shared/core/library';
import { Scanner } from './shared/core/scanner';
import { useGlobalState } from './web/state';

app.setName('Nova');

const data_dir = path.join(app.getPath('appData'), 'Nova');

process.env.db_url = path.join(data_dir, 'nova.db');
process.env.cache_dir = path.join(data_dir, 'Library');
process.env.data_dir = data_dir;
process.env.source_dir = path.join(`${os.homedir()}/Downloads/Comics`);
process.env.lib_dir = path.join(data_dir, 'Library');
process.env.error_dump = path.join(data_dir, 'ErrorDump.json');
process.env.index_file = path.join(data_dir, 'indexer.json');

if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('nova', process.execPath, [
      path.resolve(process.argv[1]),
    ]);
  }
} else {
  app.setAsDefaultProtocolClient('nova');
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'cover',
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);

const createWindow = () => {
  const instanceLock = app.requestSingleInstanceLock();

  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  fs.mkdir(path.join(data_dir, 'Library'), (err) => {
    if (err) {
      console.log(err);
      return;
    }
  });

  const mainWindow = new BrowserWindow({
    frame: false,
    show: false,
    width: width - 25,
    height: height - 25,
    minWidth: width - 40,
    minHeight: height - 40,
    webPreferences: {
      sandbox: false,
      preload: path.join(__dirname, '../preload/preload.js'),
    },
  });

  createIPCHandler({
    router: appRouter,
    windows: [mainWindow],
    createContext,
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow.show();
  });

  if (import.meta.env.DEV) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  if (!instanceLock) {
    app.quit();
  } else {
    app.on('second-instance', (_, command, __) => {
      _.preventDefault();
      if (mainWindow) {
        if (mainWindow.isMaximized()) mainWindow.restore();
        mainWindow.focus();
        const path = command.pop();

        if (!path) return;

        console.log('DEEPLINK PATH RECEIVED');
        console.log({ path });
      }
    });
  }
  // mainWindow.webContents.openDevTools({ mode: 'bottom' });
};

app.whenReady().then(() => {
  createWindow();
  const loop = libraryRT.runFork(
    Effect.flatMap(Scanner, (s) =>
      s.autoScan(
        Effect.succeed([useGlobalState.getState().sourceDirectory!]),
        '15 minutes',
      ),
    ),
  );

  const dir = path.join(app.getPath('userData'), 'covers');
  protocol.handle('cover', (request) => {
    const key = decodeURIComponent(new URL(request.url).pathname.slice(1));
    if (!/^[\w-]+$/.test(key)) return new Response('bad key', { status: 400 }); // blocks path traversal
    return net.fetch(pathToFileURL(path.join(dir, `${key}.jpg`)).toString());
  });

  app.on('before-quit', () => libraryRT.runFork(Fiber.interrupt(loop)));
});

app.once('window-all-closed', () => {
  app.quit();
});
