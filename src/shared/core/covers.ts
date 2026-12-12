import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { asc, eq, isNull } from 'drizzle-orm';
import { Effect } from 'effect';
import { createExtractorFromFile } from 'node-unrar-js';
import sharp from 'sharp';
import * as yauzl from 'yauzl';
import { type Book, books } from '../schema';
import { Db } from './db';
import { naturalSortKey } from './keys';

const IMAGE_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.bmp',
  '.avif',
  '.tiff',
  '.tif',
]);

const COVER_WIDTH = 360;
const COVER_QUALITY = 80;

type BookCoverTarget = Pick<
  Book,
  'id' | 'path' | 'size' | 'mtimeMs' | 'coverKey'
>;

export const getCoversDir = (): string =>
  process.env.covers_dir ??
  path.join(process.env.data_dir ?? process.cwd(), 'covers');

export const coverKeyFor = (
  book: Pick<Book, 'path' | 'size' | 'mtimeMs'>,
): string =>
  createHash('sha256')
    .update(`${book.path}:${book.size}:${book.mtimeMs}`)
    .digest('hex')
    .slice(0, 24);

const isCandidateImage = (entryName: string): boolean => {
  const normalized = entryName.replace(/\\/g, '/');
  if (!normalized || normalized.endsWith('/')) return false;
  const parts = normalized.split('/');
  if (parts.some((p) => p === '__MACOSX')) return false;
  const base = parts[parts.length - 1] ?? '';
  if (!base || base.startsWith('._')) return false;
  return IMAGE_EXTS.has(path.extname(base).toLowerCase());
};

const pickFirstImage = <T>(
  items: ReadonlyArray<T>,
  nameOf: (item: T) => string,
) => {
  let best: T | null = null;
  let bestKey = '';
  for (const item of items) {
    const name = nameOf(item);
    if (!isCandidateImage(name)) continue;
    const key = naturalSortKey(name.replace(/\\/g, '/'));
    if (best === null || key < bestKey) {
      best = item;
      bestKey = key;
    }
  }
  return best;
};

const fileExists = async (filePath: string): Promise<boolean> => {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
};

const extractZipCover = (archivePath: string): Promise<Buffer | null> =>
  new Promise((resolve, reject) => {
    yauzl.open(
      archivePath,
      { lazyEntries: true, autoClose: false },
      (openErr, zipfile) => {
        if (openErr || !zipfile) {
          reject(openErr ?? new Error(`Failed to open ${archivePath}`));
          return;
        }

        const candidates: yauzl.Entry[] = [];
        let settled = false;

        const finish = (fn: () => void) => {
          if (settled) return;
          settled = true;
          try {
            zipfile.close();
          } catch {
            // ignore close error
          }
          fn();
        };

        zipfile.on('error', (err) => finish(() => reject(err)));

        zipfile.on('entry', (entry: yauzl.Entry) => {
          if (isCandidateImage(entry.fileName)) {
            candidates.push(entry);
          }
          zipfile.readEntry();
        });

        zipfile.on('end', () => {
          const best = pickFirstImage(candidates, (e) => e.fileName);
          if (!best) {
            finish(() => resolve(null));
            return;
          }

          zipfile.openReadStream(best, (streamErr, stream) => {
            if (streamErr || !stream) {
              finish(() =>
                reject(
                  streamErr ?? new Error(`Failed to read ${best.fileName}`),
                ),
              );
              return;
            }

            const chunks: Buffer[] = [];
            stream.on('data', (chunk: Buffer) => chunks.push(chunk));
            stream.on('error', (err) => finish(() => reject(err)));
            stream.on('end', () =>
              finish(() => resolve(Buffer.concat(chunks))),
            );
          });
        });

        zipfile.readEntry();
      },
    );
  });

const extractRarCover = async (archivePath: string): Promise<Buffer | null> => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nova-cover-'));
  try {
    const extractor = await createExtractorFromFile({
      filepath: archivePath,
      targetPath: tmpDir,
    });
    const { fileHeaders } = extractor.getFileList();
    const candidates = [...fileHeaders].filter(
      (h) => !h.flags.directory && isCandidateImage(h.name),
    );
    const best = pickFirstImage(candidates, (h) => h.name);
    if (!best) return null;

    const { files } = extractor.extract({ files: [best.name] });
    for (const _ of files) {
      // Iterate lazy generator so extraction writes the target file to tmpDir.
    }

    const extractedPath = path.join(tmpDir, ...best.name.split(/[\\/]/));
    return await fs.readFile(extractedPath);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
};

const extractFirstImage = async (
  archivePath: string,
): Promise<Buffer | null> => {
  const ext = path.extname(archivePath).toLowerCase();
  if (ext === '.cbz' || ext === '.zip') {
    return extractZipCover(archivePath);
  }
  if (ext === '.cbr' || ext === '.rar') {
    return extractRarCover(archivePath);
  }
  return null;
};

const writeThumbnail = async (
  raw: Buffer,
  targetPath: string,
): Promise<void> => {
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  const thumb = await sharp(raw)
    .rotate()
    .resize({ width: COVER_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: COVER_QUALITY })
    .toBuffer();

  const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tmpPath, thumb);
  await fs.rename(tmpPath, targetPath);
};

export class Covers extends Effect.Service<Covers>()('library/Covers', {
  effect: Effect.gen(function* () {
    const db = yield* Db;
    const inFlight = new Map<number, Promise<string | null>>();
    const extractionLock = yield* Effect.makeSemaphore(3);

    const generateAndSave = async (
      book: BookCoverTarget,
      key: string,
      targetPath: string,
    ): Promise<string | null> => {
      try {
        const raw = await extractFirstImage(book.path);
        if (!raw) return null;
        await writeThumbnail(raw, targetPath);
        await db.orm
          .update(books)
          .set({ coverKey: key })
          .where(eq(books.id, book.id));
        return targetPath;
      } catch (err) {
        console.warn(`cover generation failed for ${book.path}:`, err);
        return null;
      }
    };

    const ensureForBook = (book: BookCoverTarget) =>
      Effect.promise(async () => {
        const key = coverKeyFor(book);
        const targetPath = path.join(getCoversDir(), `${key}.jpg`);

        if (await fileExists(targetPath)) {
          if (book.coverKey !== key) {
            await db.orm
              .update(books)
              .set({ coverKey: key })
              .where(eq(books.id, book.id));
          }
          return targetPath;
        }

        const existing = inFlight.get(book.id);
        if (existing) return existing;

        const task = Effect.runPromise(
          extractionLock.withPermits(1)(
            Effect.promise(() => generateAndSave(book, key, targetPath)),
          ),
        ).finally(() => {
          inFlight.delete(book.id);
        });
        inFlight.set(book.id, task);
        return task;
      });

    const ensureForBookId = (bookId: number) =>
      db
        .query((orm) =>
          orm
            .select({
              id: books.id,
              path: books.path,
              size: books.size,
              mtimeMs: books.mtimeMs,
              coverKey: books.coverKey,
            })
            .from(books)
            .where(eq(books.id, bookId))
            .get(),
        )
        .pipe(
          Effect.flatMap((book) =>
            book ? ensureForBook(book) : Effect.succeed<string | null>(null),
          ),
        );

    const ensureForKey = (key: string) =>
      Effect.gen(function* () {
        const directPath = path.join(getCoversDir(), `${key}.jpg`);
        if (yield* Effect.promise(() => fileExists(directPath))) {
          return directPath;
        }

        const book = yield* db.query((orm) =>
          orm
            .select({
              id: books.id,
              path: books.path,
              size: books.size,
              mtimeMs: books.mtimeMs,
              coverKey: books.coverKey,
            })
            .from(books)
            .where(eq(books.coverKey, key))
            .get(),
        );

        return book ? yield* ensureForBook(book) : null;
      });

    const generateMissing = (concurrency = 3) =>
      Effect.gen(function* () {
        const pending = yield* db.query((orm) =>
          orm
            .select({
              id: books.id,
              path: books.path,
              size: books.size,
              mtimeMs: books.mtimeMs,
              coverKey: books.coverKey,
            })
            .from(books)
            .where(isNull(books.coverKey))
            .orderBy(asc(books.id))
            .all(),
        );

        if (pending.length === 0) return 0;

        const results = yield* Effect.forEach(
          pending,
          (book) => ensureForBook(book),
          { concurrency },
        );

        return results.filter((p) => p !== null).length;
      });

    return {
      ensureForBook,
      ensureForBookId,
      ensureForKey,
      generateMissing,
    } as const;
  }),
}) {}
