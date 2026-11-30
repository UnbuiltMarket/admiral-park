import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

export function publicApartmentFeedTargets(filename) {
    return [new URL(`../data/public/${filename}`, import.meta.url), new URL(`../data/${filename}`, import.meta.url)];
}

export async function writePublicApartmentFeed(targets, serialized) {
    await mkdir(new URL('../data/public/', import.meta.url), { recursive: true });
    const staged = targets.map(target => ({ target, buffer: new URL(`.${randomUUID()}.tmp`, target) }));
    try {
        for (const { buffer } of staged) await writeFile(buffer, serialized, { encoding: 'utf8', flag: 'wx' });
        for (const { target, buffer } of staged) await rename(buffer, target);
    } finally {
        for (const { buffer } of staged) await rm(buffer, { force: true });
    }
}
