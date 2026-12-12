import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';

app.setName('Nova');

const data_dir = path.join(app.getPath('appData'), 'Nova');
const covers_dir = path.join(data_dir, 'covers');
fs.mkdirSync(path.join(data_dir, 'Library'), { recursive: true });
fs.mkdirSync(covers_dir, { recursive: true });

process.env.db_url = path.join(data_dir, 'nova.db');
process.env.cache_dir = path.join(data_dir, 'Library');
process.env.covers_dir = covers_dir;
process.env.data_dir = data_dir;
process.env.source_dir = path.join(os.homedir(), 'Downloads', 'Comics');
process.env.lib_dir = path.join(data_dir, 'Library');
process.env.error_dump = path.join(data_dir, 'ErrorDump.json');
process.env.index_file = path.join(data_dir, 'indexer.json');
