import type { BookMetadata, SyncedBook } from '../types/CloudStorageProvider.js';
export declare function position(book: BookMetadata): {
    epAnchor?: {} | undefined;
    last: number;
    scroll: number;
    epOffset: number;
};
export declare function differentPosition(local: BookMetadata, remote: BookMetadata): boolean;
export declare function progressKey(book: BookMetadata): Promise<string>;
export interface ProgressChoice {
    key: string;
    bookId: string;
    title: string;
    format: string;
    local: ReturnType<typeof position>;
    remote: ReturnType<typeof position>;
    modifiedAt: number;
    remoteClock: Record<string, number>;
    remoteBook: SyncedBook;
    deferred?: boolean;
}
