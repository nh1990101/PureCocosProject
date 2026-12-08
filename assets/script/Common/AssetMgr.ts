import { _decorator, Asset, assetManager, AssetManager, Component, Font, instantiate, isValid, Label, Node, path, Prefab, Sprite, SpriteAtlas, UIOpacity, Vec2 } from 'cc';
import { DEBUG } from 'cc/env';
import { Tools } from './Tools';
import { DelayedAssetCache } from './DelayedAssetCache';
import type { ManagedResource } from './DelayedAssetCache';
const { ccclass, property } = _decorator;

@ccclass('AssetMgr')
export class AssetMgr extends Component {
    private static _poolRemoveNode: Map<string, Node[]> = new Map<string, Node[]>();
    private static _poolActive: Map<string, Node[]> = new Map<string, Node[]>();
    private static readonly _pooledNodesWatched = new WeakSet<Node>();
    private static readonly _managedPrefabBindings = new WeakMap<Node, { key: string; delaySeconds?: number; released: boolean }>();
    public static REMOVE_POS = new Vec2(10000, 10000);
    public static remoteBundle: AssetManager.Bundle;
    public static PreloadDir = ["Windows", "Common"];
    /** 无人使用后保留资源的默认秒数；releaseRes 可按调用覆盖。 */
    public static resourceReleaseDelay = 15;
    private static readonly _resourceCache = new DelayedAssetCache(
        <T extends Asset>(resourcePath: string, type: new () => T) => AssetMgr.getRes(resourcePath, type),
        'remote'
    );

    /** 动态图片、图集的受管加载入口，原 getRes 保留现有语义。 */
    public static acquireRes<T extends Asset>(resourcePath: string, type: new () => T): Promise<ManagedResource<T>> {
        return this._resourceCache.acquire(resourcePath, type);
    }

    /** 给外部传入的动画帧登记一次使用，不重新加载。 */
    public static retainRes<T extends Asset>(asset: T): ManagedResource<T> {
        return this._resourceCache.retain(asset);
    }

    /** 归还一次使用，倒计时只针对无人使用资源的那份缓存引用。 */
    public static releaseRes(key: string, delaySeconds = AssetMgr.resourceReleaseDelay): void {
        this._resourceCache.release(key, delaySeconds);
    }

    public static getResCacheInfo() {
        return this._resourceCache.inspect();
    }

    /** 创建受管预制体实例，节点销毁时自动归还 Prefab 引用到延时缓存。 */
    public static async createManagedPrefab<T extends Component>(url: string, pos: Vec2, parent: Node | null, componentType: new () => T, releaseDelaySeconds?: number): Promise<T> {
        const managed = await this.acquireRes(url, Prefab);
        if (parent && !isValid(parent, true)) {
            this.releaseRes(managed.key, releaseDelaySeconds);
            throw new Error(`父节点已失效，取消创建预制体：${url}`);
        }

        let node: Node | null = null;
        let boundDestroy = false;
        try {
            node = instantiate(managed.asset);
            if (!node) {
                throw new Error(`实例化预制体失败：${url}`);
            }
            this.bindManagedPrefabRelease(node, managed.key, releaseDelaySeconds);
            boundDestroy = true;

            node.setPosition(pos.toVec3());
            if (parent) {
                node.setParent(parent);
            }
            if (!isValid(node, true)) {
                throw new Error(`预制体挂载期间节点已销毁：${url}`);
            }
            let comp = node.getComponent(componentType);
            if (!comp) {
                comp = node.addComponent(componentType);
            }
            return comp;
        } catch (err) {
            if (node && boundDestroy) {
                if (isValid(node, true)) {
                    node.active = false;
                    node.removeFromParent();
                    node.destroy();
                }
            } else {
                if (node && isValid(node, true)) {
                    node.destroy();
                }
                this.releaseRes(managed.key, releaseDelaySeconds);
            }
            throw err;
        }
    }

    /** 将受管 Prefab 的资源 key 绑定到实例节点，随节点销毁归还一次使用引用。 */
    private static bindManagedPrefabRelease(node: Node, key: string, delaySeconds?: number): void {
        this._managedPrefabBindings.set(node, { key, delaySeconds, released: false });
        node.once(Node.EventType.NODE_DESTROYED, this.onManagedPrefabNodeDestroyed, this);
    }

    private static onManagedPrefabNodeDestroyed(node: Node): void {
        const binding = this._managedPrefabBindings.get(node);
        if (!binding || binding.released) {
            return;
        }
        binding.released = true;
        this._managedPrefabBindings.delete(node);
        try {
            this.releaseRes(binding.key, binding.delaySeconds);
        } catch (err) {
            console.error(`归还预制体资源失败 ${binding.key}:`, err);
        }
    }

    start() {

    }
    /**加载游戏资源包 */
    public static async preloadBundle() {
        return new Promise((resolve, reject) => {
            console.log("加载remote包")
            assetManager.loadBundle(this.getUrl() + "remote", (err, data) => {
                if (err) {
                    console.error("bundle加载失败：" + err.message);
                    reject(err);
                } else {
                    this.remoteBundle = data;
                    resolve(data);
                }
            });
        })
    }
    // 预加载游戏预制体
    public static async preloadGamePrefab(proCallFunc?: Function): Promise<void> {
        await Promise.all(this.PreloadDir.map(dir => new Promise<void>((resolve, reject) => {
            this.remoteBundle.preloadDir(dir, (finished, total, item) => {
                if (proCallFunc) {
                    proCallFunc(finished, total, item);
                }
            }, error => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        })));
    }
    /**资源路径管理（cdn地址） */
    public static getUrl(): string {
        return "resources/"
    }
    /**游戏配置路径 */
    public static getConfigUrl(): string {
        return path.join(this.getUrl(), "ConfigForClient.zip")
    }
    /**字体路径 */
    public static getFontUrl(): string {
        return path.join(this.getUrl(), "ChillRoundFBold")
    }
    /**创建预制体对象（非对象池） */
    public static createPrefab(name: string, pos: Vec2, parent: Node) {
        return new Promise((resolve, reject) => {
            this.getRes(name, Prefab).then(data => {
                if (data) {
                    var obj = instantiate(data);
                    if (obj) {
                        obj.setPosition(pos.toVec3());
                        obj.setParent(parent);
                        resolve(obj);
                    } else {
                        reject("Failed to instantiate prefab.");
                    }
                } else {
                    reject("Failed to load prefab data.");
                }
            }).catch(error => {
                reject(error);
            });
        });
    }
    public static instantiate(prefab: Prefab) {
        return instantiate(prefab)
    }
    public static removeInstant(obj: Node) {
        obj.removeFromParent();
    }
    public static getRes<T extends Asset>(name: string, cls: new () => T) {

        return this.getResByBundle(name, cls)

    }
    public static getResByBundle<T extends Asset>(name: string, cls: new () => T): Promise<T> {

        return new Promise<T>((resolve, reject) => {
            this.remoteBundle.load(name, cls, null, (err, data) => {
                if (err) {
                    console.error(err.message);
                    reject(err);
                } else {
                    resolve(data);
                }
            })
        })

    }
    public static getRemoteResByUrl<T extends Asset>(remoteUrl: string, cls: new () => T, ext: string) {

        return new Promise<T>((resolve, reject) => {
            assetManager.loadRemote<T>(remoteUrl, { ext: ext }, function (err, imageAsset) {
                if (err) {
                    console.log(err)
                }
                resolve(imageAsset)
                // ...
            });
        })
    }
    public static getActPrefab(prefabName: string): Node[] {
        return this._poolActive.get(prefabName);
    }
    /**从预制体实例化对象 - 带泛型支持 */
    public static createPrefabFromPoolByPrefab<T extends Component = Component>(prefab: Prefab, componentType?: new () => T) {
        const prefabName = prefab.name;
        // 如果指定了组件类型，pool key 加上组件名称。用 getClsName，压缩后 .name 会重名
        const poolKey = componentType ? `${prefabName}_${Tools.getClsName(componentType)}` : prefabName;

        const cachedNode = this.popValidPooledNode(poolKey);
        let node: Node;

        let arrActive = this._poolActive.get(poolKey);
        if (!arrActive) {
            arrActive = [];
            this._poolActive.set(poolKey, arrActive);
        }

        if (cachedNode) {
            node = cachedNode;
        } else {
            node = this.instantiate(prefab);
        }

        if (!node['_prefabName']) {
            node['_prefabName'] = prefabName;
        }
        if (!node['_poolKey']) {
            node['_poolKey'] = poolKey;
        }
        this.watchPooledNodeDestroy(node);

        if (arrActive.indexOf(node) < 0) {
            Tools.insertArr(arrActive, node);
        }

        // 如果指定了组件类型，确保组件存在
        if (componentType) {
            let comp = node.getComponent(componentType);
            if (!comp) {
                comp = node.addComponent(componentType);
            }
            // return comp;
        }

        return node;
    }

    /**创建预制体对象（对象池）- 自动挂载脚本（componentType）可当预制体作为皮肤使用，不同脚本可挂载同一个预制体 */
    public static async createPrefabFromPool<T extends Component>(
        url: string,
        pos: Vec2,
        parent: Node,
        componentType: (new () => T),
        keepWorldTransform: boolean = false,
        isInitPool?: boolean
    ): Promise<T> {
        return new Promise<T>((resolve, reject) => {
            const prefabName = Tools.getPrefabName(url);
            // 如果指定了组件类型，pool key 加上组件名称。用 getClsName，压缩后 .name 会重名
            const poolKey = componentType ? `${prefabName}_${Tools.getClsName(componentType)}` : prefabName;

            let arrRemove = this._poolRemoveNode.get(poolKey);
            let node: Node;
            let arrActive = this._poolActive.get(poolKey);

            if (!arrActive) {
                arrActive = [];
                this._poolActive.set(poolKey, arrActive);
            }

            const cachedNode = !isInitPool ? this.popValidPooledNode(poolKey) : null;
            if (cachedNode) {
                node = cachedNode;
                // 确保节点已经有 _prefabName 和 _poolKey 属性
                if (!node['_prefabName']) {
                    node['_prefabName'] = prefabName;
                }
                if (!node['_poolKey']) {
                    node['_poolKey'] = poolKey;
                }
                this.watchPooledNodeDestroy(node);
                if (arrActive.indexOf(node) < 0) {
                    Tools.insertArr(arrActive, node);
                }
                const uiOpacity = node.getComponent(UIOpacity);
                if (uiOpacity) uiOpacity.opacity = 255;
                node.active = true;

                if (node.parent != parent) {
                    node.setParent(parent, true);
                }
                if (keepWorldTransform) {
                    node.setWorldPosition(pos.toVec3());
                } else {
                    node.setPosition(pos.toVec3());
                }
                // 返回组件或节点
                if (componentType) {
                    let comp = node.getComponent(componentType);
                    if (!comp) {
                        comp = node.addComponent(componentType);
                    }
                    resolve(comp);
                }
            } else {
                this.createPrefab(url, pos, parent).then((node: Node) => {
                    // 存储预制体名字和 pool key 到节点上
                    node['_prefabName'] = prefabName;
                    node['_poolKey'] = poolKey;
                    this.watchPooledNodeDestroy(node);

                    // 如果指定了组件类型，确保组件存在
                    if (componentType) {
                        let comp = node.getComponent(componentType);
                        if (!comp) {
                            comp = node.addComponent(componentType);
                        }
                    }

                    if (isInitPool) {
                        if (!arrRemove) {
                            arrRemove = [];
                            this._poolRemoveNode.set(poolKey, arrRemove);
                        }
                        Tools.insertArr(arrRemove, node);
                    } else {
                        if (arrActive.indexOf(node) < 0) {
                            Tools.insertArr(arrActive, node);
                        }
                    }

                    // 返回组件或节点
                    if (componentType) {
                        const comp = node.getComponent(componentType);
                        resolve(comp);
                    }
                }).catch(error => {
                    reject(error);
                });
            }
        });
    }

    /**查找节点对应的对象池 key（兜底方案） */
    private static findPoolKeyByNode(node: Node): string | null {
        for (let [poolKey, nodes] of this._poolActive) {
            if (nodes.indexOf(node) > -1) {
                return poolKey;
            }
        }
        return null;
    }
    /** 监听池化节点销毁，避免父窗口销毁后对象池残留失效节点。 */
    private static watchPooledNodeDestroy(node: Node): void {
        if (this._pooledNodesWatched.has(node)) {
            return;
        }
        this._pooledNodesWatched.add(node);
        node.once(Node.EventType.NODE_DESTROYED, this.onPooledNodeDestroyed, this);
    }

    private static onPooledNodeDestroyed(node: Node): void {
        this.detachNodeFromPool(node);
    }

    /** 从活跃池与回收池中移除指定节点。 */
    private static detachNodeFromPool(node: Node, poolKey?: string): void {
        if (!node) {
            return;
        }
        const resolvedKey = poolKey || node['_poolKey'] || node['_prefabName'] || this.findPoolKeyByNode(node);
        if (resolvedKey) {
            this.removeNodeFromList(this._poolActive.get(resolvedKey), node);
            this.removeNodeFromList(this._poolRemoveNode.get(resolvedKey), node);
            return;
        }
        this._poolActive.forEach((nodes) => {
            this.removeNodeFromList(nodes, node);
        });
        this._poolRemoveNode.forEach((nodes) => {
            this.removeNodeFromList(nodes, node);
        });
    }

    private static removeNodeFromList(list: Node[] | undefined, target: Node): void {
        if (!list) {
            return;
        }
        const idx = list.indexOf(target);
        if (idx > -1) {
            list.splice(idx, 1);
        }
    }

    /** 从回收池取出一个仍有效的节点，跳过正在销毁或已失效的节点。 */
    private static popValidPooledNode(poolKey: string): Node | null {
        const arrRemove = this._poolRemoveNode.get(poolKey);
        if (!arrRemove) {
            return null;
        }
        while (arrRemove.length > 0) {
            const candidate = arrRemove.shift();
            if (candidate && isValid(candidate, true)) {
                return candidate;
            }
        }
        return null;
    }

    /**移除对象
     * 使用该方法的话需要从对象池创建，即createPrefabFromPool,不然不会进入池化
    */
    public static removeNode(node: Node, poolKey?: string) {
        if (!isValid(node, true)) {
            this.detachNodeFromPool(node, poolKey);
            return;
        }
        node.active = false;
        // node.setPosition(AssetMgr.REMOVE_POS)

        // node.removeFromParent();

        // 优先使用 _poolKey（支持泛型区分），其次使用 _prefabName（向后兼容）
        if (!poolKey) {
            poolKey = node['_poolKey'] || node['_prefabName'];
        }

        // 如果还是没有，则尝试遍历查找（兜底方案）
        if (!poolKey) {
            poolKey = this.findPoolKeyByNode(node);
        }

        if (!poolKey) {
            console.warn('无法找到节点对应的对象池 key');
            return;
        }

        this.watchPooledNodeDestroy(node);
        var arrActive = this._poolActive.get(poolKey);
        if (arrActive) {
            var idx = arrActive.indexOf(node);
            if (idx > -1) {
                arrActive.splice(idx, 1);
            }
        }
        var arrRemove = this._poolRemoveNode.get(poolKey);
        if (!arrRemove) {
            arrRemove = [];
            this._poolRemoveNode.set(poolKey, arrRemove);
        }
        if (arrRemove.indexOf(node) < 0) {
            // arrRemove.push(node)
            Tools.insertArr(arrRemove, node);
        }
    }
    public static removeAllByType(prefabName: string, callFunc?: Function) {
        var arrActive = this._poolActive.get(prefabName)
        if (arrActive) {
            while (arrActive.length > 0) {
                let item = arrActive.shift()
                if (callFunc) {
                    callFunc(item)
                }
                this.removeNode(item, prefabName);
            }

        }
    }
    public static clearPools() {
        // this._poolActive.forEach((itemPools: cc.Node[], name: string) => {

        // });
        this._poolRemoveNode = new Map<string, Node[]>();
        this._poolActive = new Map<string, Node[]>();
    }
    public static async setSpriteFromAtlas(resName: string, sprite: Sprite, atlasName = "ui/commonUI") {
        return new Promise((resolve, reject) => {

            AssetMgr.getRes(atlasName, SpriteAtlas).then(atlas => {

                const frame = atlas.getSpriteFrame(resName);
                sprite.spriteFrame = frame;
                resolve(sprite)
            })
        })
    }
    public static async loadFontRes() {

        return new Promise((resolve, reject) => {
            if (DEBUG) {
                AssetMgr.getRes(AssetMgr.getFontUrl(), Font).then(file => {
                    this.successLoadFont(file)
                    resolve(null)
                })
            } else {
                AssetMgr.getRemoteResByUrl(AssetMgr.getFontUrl(), Font, ".otf").then(file => {
                    this.successLoadFont(file)
                    resolve(null)
                })
            }
        })


    }
    /**设置系统字体 */
    private static successLoadFont(font: Font) {
        const oldonLoad = Label.prototype["onLoad"];

        Label.prototype["onLoad"] = function () {
            //设置默认字体
            this.font = font;
            //调用原有·onLoad
            if (oldonLoad) oldonLoad.call(this);
        }

    }
}


