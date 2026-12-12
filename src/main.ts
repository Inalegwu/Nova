import './bootstrap';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, BrowserWindow, net, protocol, screen } from 'electron';
import { createIPCHandler } from 'trpc-electron/main';
import { createContext } from '@/shared/context';
import { coverClient } from '@/shared/core/cover-client';
import { getCoversDir } from '@/shared/core/covers';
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

const fileExists = async (filePath: string): Promise<boolean> => {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
};

const serveCoverFile = async (filePath: string, cacheControl: string) => {
  const res = await net.fetch(pathToFileURL(filePath).toString());
  if (!res.ok) return new Response('cover not found', { status: 404 });
  return new Response(res.body, {
    status: res.status,
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': cacheControl,
    },
  });
};

app.whenReady().then(async () => {
  await migrateDb();
  await import('./workers/executor');
  createWindow();

  protocol.handle('cover', async (request) => {
    const url = new URL(request.url);
    const rawKey = url.pathname.replace(/^\/+/, '');
    const key = decodeURIComponent(rawKey);
    if (!/^[\w-]+$/.test(key)) return new Response('bad key', { status: 400 }); // blocks path traversal

    if (url.hostname === 'book') {
      const bookId = Number(key);
      if (!Number.isInteger(bookId) || bookId <= 0) {
        return new Response('bad book id', { status: 400 });
      }
      const cachedPath = coverClient.getCachedBookPath(bookId);
      if (cachedPath) {
        if (await fileExists(cachedPath)) {
          return serveCoverFile(cachedPath, 'public, max-age=3600');
        }
        coverClient.invalidateBookPath(bookId);
      }
      const filePath = await coverClient.resolve('book', key);
      if (!filePath) return new Response('cover not found', { status: 404 });
      return serveCoverFile(filePath, 'public, max-age=3600');
    }

    if (url.hostname === 'key' || url.hostname === '') {
      const directPath = path.join(getCoversDir(), `${key}.jpg`);
      if (await fileExists(directPath)) {
        return serveCoverFile(
          directPath,
          'public, max-age=31536000, immutable',
        );
      }
      const filePath = await coverClient.resolve('key', key);
      if (!filePath) return new Response('cover not found', { status: 404 });
      return serveCoverFile(filePath, 'public, max-age=31536000, immutable');
    }

    return new Response('bad cover target', { status: 400 });
  });
});

app.once('before-quit', () => {
  coverClient.terminate();
});

app.once('window-all-closed', () => {
  app.quit();
});
