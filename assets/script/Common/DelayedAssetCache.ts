import { Asset, js } from 'cc';

export type ResourceType<T extends Asset> = new () => T;
export type ResourceLoader = <T extends Asset>(path: string, type: ResourceType<T>) => Promise<T>;

/** 每次取得对应一次 release；key 是资源地址，asset 是供本次使用的资源。 */
export interface ManagedResource<T extends Asset> {
    readonly key: string;
    readonly asset: T;
}

interface ResourceEntry {
    asset: Asset;
    users: number;
    timer: ReturnType<typeof setTimeout> | null;
}

/**
 * 由 AssetMgr 持有，统一管理动态资源的使用引用和闲置缓存。
 * 一个资源一份缓存引用、每个使用者一份引用；无人使用后才延时归还缓存引用。
 * 这里只管理取用与归还，不关联窗口关闭，不强制释放共享资源。
 */
export class DelayedAssetCache {
    private readonly entries = new Map<string, ResourceEntry>();
    private readonly loading = new Map<string, Promise<ResourceEntry>>();
    private readonly assetKeys = new WeakMap<Asset, string>();
    private nextExternalId = 1;

    constructor(private readonly load: ResourceLoader, private readonly bundleName = 'remote') {}

    /** 普通图片和图集按 Bundle、类型、加载路径管理；同路径并发加载只建一条记录。 */
    public async acquire<T extends Asset>(path: string, type: ResourceType<T>): Promise<ManagedResource<T>> {
        const key = `${this.bundleName}:${js.getClassName(type)}:${path}`;
        let entry = this.entries.get(key);
        if (!entry) {
            let pending = this.loading.get(key);
            if (!pending) {
                pending = this.load(path, type)
                    .then(asset => this.createEntry(key, asset))
                    .finally(() => this.loading.delete(key));
                this.loading.set(key, pending);
            }
            entry = await pending;
        }
        return this.useEntry<T>(key, entry);
    }

    /**
     * 外部 setFrames 传入的资源没有加载路径，不能猜路径。
     * 已经登记过的对象沿用原 key；其余对象使用本缓存内唯一的 external key。
     */
    public retain<T extends Asset>(asset: T): ManagedResource<T> {
        let key = this.assetKeys.get(asset);
        if (!key) {
            key = `${this.bundleName}:external:${js.getClassName(asset.constructor)}:${this.nextExternalId++}`;
        }
        const entry = this.entries.get(key) ?? this.createEntry(key, asset);
        return this.useEntry<T>(key, entry);
    }

    /**
     * 立即归还这次使用。最后一位使用者归还时，按此次传入的秒数保留缓存。
     * delaySeconds = 0 表示无人使用后立即归还缓存引用。
     */
    public release(key: string, delaySeconds = 15): void {
        if (!Number.isFinite(delaySeconds) || delaySeconds < 0) {
            throw new RangeError('delaySeconds 必须是大于等于 0 的有限秒数。');
        }
        const entry = this.entries.get(key);
        if (!entry || entry.users === 0) {
            throw new Error(`资源没有可归还的使用引用：${key}`);
        }

        entry.users--;
        entry.asset.decRef();
        if (entry.users > 0) return;

        if (delaySeconds === 0) {
            this.entries.delete(key);
            entry.asset.decRef();
            return;
        }

        // 每个资源只有这一个任务；再次 useEntry 时统一取消它。
        entry.timer = setTimeout(() => {
            entry.timer = null;
            this.entries.delete(key);
            entry.asset.decRef();
        }, delaySeconds * 1000);
    }

    /** 仅供检查使用数量与待回收情况，不暴露内部集合或资源对象。 */
    public inspect(): Array<{ key: string; users: number; refCount: number; pendingRelease: boolean }> {
        return Array.from(this.entries, ([key, entry]) => ({
            key,
            users: entry.users,
            refCount: entry.asset.refCount,
            pendingRelease: entry.timer !== null,
        }));
    }

    private createEntry(key: string, asset: Asset): ResourceEntry {
        asset.addRef(); // 本资源唯一的一份缓存引用。
        const entry: ResourceEntry = { asset, users: 0, timer: null };
        this.entries.set(key, entry);
        this.assetKeys.set(asset, key);
        return entry;
    }

    private useEntry<T extends Asset>(key: string, entry: ResourceEntry): ManagedResource<T> {
        if (entry.timer !== null) {
            clearTimeout(entry.timer);
            entry.timer = null;
        }
        entry.asset.addRef(); // 这位使用者自己的一份引用。
        entry.users++;
        return { key, asset: entry.asset as T };
    }
}
