import { sys } from 'cc';

interface CacheRecord<T> {
    value: T;
    expiresAt: number;
}

/**
 * 基于 localStorage 的持久化缓存，仅支持 JSON 可序列化的数据。
 * 每个命名空间只有一个实例，不同命名空间的缓存互不影响。
 *
 * const cache = LocalStorageCache.getInstance('player_1001');
 * cache.set('profile', { name: '玩家' }, 60 * 1000); // 缓存 1 分钟
 * const profile = cache.get('profile', { name: '' });
 * cache.remove('profile');
 */
export class LocalStorageCache {
    private static readonly _instances = new Map<string, LocalStorageCache>();
    private readonly _prefix: string;

    private constructor(namespace: string) {
        this._prefix = `local_cache:${encodeURIComponent(namespace)}:`;
    }

    /** 获取指定命名空间的单例，省略参数时使用全局默认实例。 */
    public static getInstance(namespace: string = 'default'): LocalStorageCache {
        let instance = LocalStorageCache._instances.get(namespace);
        if (!instance) {
            instance = new LocalStorageCache(namespace);
            LocalStorageCache._instances.set(namespace, instance);
        }
        return instance;
    }

    /** 写入缓存。ttlMs 单位为毫秒，0 表示永久；参数无效或写入失败返回 false。 */
    public set<T>(key: string, value: T, ttlMs: number = 0): boolean {
        if (!Number.isFinite(ttlMs) || ttlMs < 0) return false;
        const expiresAt = ttlMs > 0 ? Date.now() + ttlMs : 0;
        if (!Number.isFinite(expiresAt)) return false;

        try {
            const record: CacheRecord<T> = { value, expiresAt };
            const raw = JSON.stringify(record);
            // undefined、函数、Symbol，以及返回 undefined 的 toJSON 会丢失 value。
            if (!Object.prototype.hasOwnProperty.call(JSON.parse(raw), 'value')) return false;
            sys.localStorage.setItem(this.getKey(key), raw);
            return true;
        } catch {
            // 包括循环引用、存储空间不足以及存储权限受限。
            return false;
        }
    }

    /** 读取缓存；不存在、已过期、数据损坏或读取失败时返回默认值，未提供时返回 null。 */
    public get<T>(key: string): T | null;
    public get<T>(key: string, defaultValue: T): T;
    public get<T>(key: string, defaultValue: T | null = null): T | null {
        const record = this.read<T>(key);
        return record ? record.value : defaultValue;
    }

    /** 是否存在未过期的缓存；null、false、0、空字符串也视为存在。 */
    public has(key: string): boolean {
        return this.read<unknown>(key) !== null;
    }

    /** 删除缓存，不存在也视为成功；存储操作失败返回 false。 */
    public remove(key: string): boolean {
        try {
            sys.localStorage.removeItem(this.getKey(key));
            return true;
        } catch {
            return false;
        }
    }

    /** 仅清空当前命名空间；中途失败返回 false，已删除的缓存不会恢复。 */
    public clear(): boolean {
        try {
            const storage = sys.localStorage;
            for (let i = storage.length - 1; i >= 0; i--) {
                const key = storage.key(i);
                if (key !== null && key.startsWith(this._prefix)) {
                    storage.removeItem(key);
                }
            }
            return true;
        } catch {
            return false;
        }
    }

    private getKey(key: string): string {
        return this._prefix + key;
    }

    private read<T>(key: string): CacheRecord<T> | null {
        try {
            const raw = sys.localStorage.getItem(this.getKey(key));
            if (raw === null) return null;

            const record = JSON.parse(raw) as CacheRecord<T>;
            if (!record || typeof record !== 'object' || Array.isArray(record)
                || !Object.prototype.hasOwnProperty.call(record, 'value')
                || typeof record.expiresAt !== 'number'
                || !Number.isFinite(record.expiresAt) || record.expiresAt < 0) {
                return null;
            }

            if (record.expiresAt > 0 && Date.now() >= record.expiresAt) {
                this.remove(key);
                return null;
            }
            return record;
        } catch {
            return null;
        }
    }
}
