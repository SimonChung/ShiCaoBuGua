import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import lockfile from 'proper-lockfile';

export const recordsDirectory = path.resolve('records');
export const isValidId = id => typeof id === 'string' && /^\d{8}-\d{6}(-\d+)?$/.test(id);

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function readRecord(directory, id) {
  if (!isValidId(id)) throw new ApiError(400, '卜卦紀錄編號無效。');
  try {
    return JSON.parse(fs.readFileSync(path.join(directory, id + '.json'), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') throw new ApiError(404, '找不到這筆卜卦紀錄。');
    throw error;
  }
}

export async function withFileLock(file, operation, retries = 0) {
  let release;
  try {
    release = await lockfile.lock(file, { realpath: false, retries, stale: 30000 });
  } catch (error) {
    if (error.code === 'ELOCKED') throw new ApiError(423, '這筆紀錄正在處理中，請稍後再查看。');
    throw error;
  }
  try {
    return await operation();
  } finally {
    await release();
  }
}

// JSON 是完整紀錄，Markdown 為匯出副本。兩份先寫完暫存檔，最後才發布 JSON。
export function writeRecord(directory, record) {
  const base = path.join(directory, record.id);
  const temp = base + '.' + randomUUID();
  try {
    fs.writeFileSync(temp + '.tmp', JSON.stringify(record, null, 2), { flag: 'wx' });
    if (typeof record.markdown === 'string') {
      fs.writeFileSync(temp + '.md.tmp', record.markdown, { flag: 'wx' });
      fs.renameSync(temp + '.md.tmp', base + '.md');
    }
    fs.renameSync(temp + '.tmp', base + '.json');
  } finally {
    fs.rmSync(temp + '.tmp', { force: true });
    fs.rmSync(temp + '.md.tmp', { force: true });
  }
}
