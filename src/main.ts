import './bootstrap';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, net, protocol, screen } from 'electron';
import { createIPCHandler } from 'trpc-electron/main';
import { createContext } from '@/shared/context';
import { migrateDb } from '@/shared/core/library';
import { appRouter } from '@/shared/routers/_app';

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

app.whenReady().then(async () => {
  await migrateDb();
  await import('./workers/executor');
  createWindow();

  const dir = path.join(app.getPath('userData'), 'covers');
  protocol.handle('cover', (request) => {
    const key = decodeURIComponent(new URL(request.url).pathname.slice(1));
    if (!/^[\w-]+$/.test(key)) return new Response('bad key', { status: 400 }); // blocks path traversal
    return net.fetch(pathToFileURL(path.join(dir, `${key}.jpg`)).toString());
  });
});

app.once('window-all-closed', () => {
  app.quit();
});
