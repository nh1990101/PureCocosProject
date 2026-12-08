import { _decorator, Color, Sprite, SpriteFrame, SpriteAtlas, Material, Vec2, UITransform, Rect, isValid } from 'cc';
import { AssetMgr } from '../../Common/AssetMgr';
import type { ManagedResource } from '../../Common/DelayedAssetCache';
import { GameUrl } from '../../Common/GameUrl';
import { ConfigMgr } from '../../Config/ConfigMgr';
import { Tools } from '../../Common/Tools';
const { ccclass, property } = _decorator;

type SpriteResource = ManagedResource<SpriteFrame | SpriteAtlas>;

@ccclass('BaseSprite')
export class BaseSprite extends Sprite {
    private _currentResPath: string = '';
    private _currentAtlasPath: string = '';
    private _isFromAtlas: boolean = false;
    // 一份动态使用对应一个 key；addRef/decRef 和资源倒计时统一由 AssetMgr 处理。
    private _ownedResource: SpriteResource | null = null;
    private load_request_id = 0;
    private strokMaterial: Material | null = null;

    onLoad(): void {
        super.onLoad();
        // 缓存材质资源，避免普通图片在初始化时创建独立材质实例。
        this.strokMaterial = this.customMaterial;
    }

    /** 只在编辑器首次添加或重置组件时调用。 */
    resetInEditor() {
        this.color = new Color(255, 255, 255, 255);
        this.type = Sprite.Type.SIMPLE;
        this.sizeMode = Sprite.SizeMode.TRIMMED;
        this.trim = false;
    }

    /** 从图集中设置图片；同图集换帧沿用当前图集的一份使用。 */
    public async setSpriteFromAtlas(resName: string, atlasName: string = GameUrl.Atlas_Common): Promise<void> {
        if (!isValid(this, true)) {
            return;
        }
        // 即使本次要求的是已显示图片，也要使先前尚未完成的另一张图片请求失效。
        const request_id = ++this.load_request_id;
        let pending: ManagedResource<SpriteAtlas> | null = null;
        try {
            const current = this._ownedResource;
            if (current && current.asset instanceof SpriteAtlas && this._currentAtlasPath === atlasName) {
                const frame = current.asset.getSpriteFrame(resName);
                if (!frame) {
                    console.error(`从图集 ${atlasName} 中找不到 sprite: ${resName}`);
                    await this.setSpriteFromSingle(GameUrl.Single_Image_Url.format("noneImg"));
                    return;
                }
                // 没有重新 acquire，同一图集内换帧不增加或归还图集引用。
                this.spriteAtlas = current.asset;
                this.spriteFrame = frame;
                this._currentResPath = resName;
                this._isFromAtlas = true;
                return;
            }

            pending = await AssetMgr.acquireRes(atlasName, SpriteAtlas);
            if (request_id !== this.load_request_id || !isValid(this, true)) {
                return;
            }
            const frame = pending.asset.getSpriteFrame(resName);
            if (!frame) {
                console.error(`从图集 ${atlasName} 中找不到 sprite: ${resName}`);
                await this.setSpriteFromSingle(GameUrl.Single_Image_Url.format("noneImg"));
                return;
            }
            const previous = this.commitResource(pending, frame, pending.asset, resName, atlasName);
            pending = null; // 显示和当前持有已接管本次资源。
            this.returnResource(previous);
        } catch (error) {
            if (request_id !== this.load_request_id || !isValid(this, true)) {
                return;
            }
            console.error(`加载图集sprite失败: ${error}`);
            await this.setSpriteFromSingle(GameUrl.Single_Image_Url.format("noneImg"));
        } finally {
            // 过期请求、缺帧和加载异常只归还本次取得的 key。
            this.returnResource(pending);
        }
    }

    /** 从单图设置图片；等待新图期间继续保留原图及其引用。 */
    public async setSpriteFromSingle(resPath: string): Promise<void> {
        if (!isValid(this, true)) {
            return;
        }
        const request_id = ++this.load_request_id;
        const current = this._ownedResource;
        if (!this._isFromAtlas && this._currentResPath === resPath && current
            && current.asset instanceof SpriteFrame && this.spriteFrame === current.asset && !this.spriteAtlas) {
            return;
        }
        const fallbackPath = GameUrl.Single_Image_Url.format("noneImg");
        let pending: ManagedResource<SpriteFrame> | null = null;
        try {
            pending = await AssetMgr.acquireRes(resPath, SpriteFrame);
            if (request_id !== this.load_request_id || !isValid(this, true)) {
                return;
            }
            const previous = this.commitResource(pending, pending.asset, null, resPath, '');
            pending = null;
            this.returnResource(previous);
        } catch (error) {
            if (request_id !== this.load_request_id || !isValid(this, true)) {
                return;
            }
            console.error(`加载单图sprite失败: ${error}`);
            if (resPath !== fallbackPath) {
                await this.setSpriteFromSingle(fallbackPath);
            }
        } finally {
            this.returnResource(pending);
        }
    }

    /** 设置图片，调用参数保持原样。 */
    public async setSprite(resName: string, atlasName?: string): Promise<void> {
        if (atlasName) {
            await this.setSpriteFromAtlas(resName, atlasName);
        } else {
            await this.setSpriteFromSingle(resName);
        }
    }

    /** 设置图标ID，对应IconData的id。没有图标资源时用问号。 */
    public async setIconData(id: number) {
        const icon = id != null ? ConfigMgr.instance.IconData.get(id) : undefined;
        if (icon && icon.res_path && icon.res_name) {
            var isAtlas = icon.res_path.includes("Atlas");
            if (isAtlas) {
                await this.setSpriteFromAtlas(icon.res_name, icon.res_path);
            } else {
                await this.setSpriteFromSingle(Tools.formatIconResUrl(icon.res_path, icon.res_name));
            }
        } else {
            await this.setSpriteFromSingle(GameUrl.Single_Image_Url.format("noneImg"));
        }
    }

    /**
     * 立即解除组件使用；只有资源最后一位使用者归还时，才开始缓存倒计时。
     * 这里只归还本组件取得的动态引用，编辑器或外部赋值不自动成为受管使用。
     */
    public releaseSprite(delaySeconds: number = AssetMgr.resourceReleaseDelay): void {
        ++this.load_request_id;
        this.spriteFrame = null;
        this.spriteAtlas = null;
        this.releaseOwnedResources(delaySeconds);
    }

    /**
     * 动画借用帧的显示入口。引用由 AnimationCom 的整段序列持有，逐帧不重复取得。
     * 接管显示会使本组件尚未完成的图片加载失效，并归还此前的动态图片引用。
     */
    public setBorrowedFrame(frame: SpriteFrame | null): void {
        ++this.load_request_id;
        this.spriteAtlas = null;
        this.spriteFrame = frame;
        this.releaseOwnedResources(AssetMgr.resourceReleaseDelay);
    }

    private commitResource(next: SpriteResource, frame: SpriteFrame, atlas: SpriteAtlas | null,
        resPath: string, atlasPath: string): SpriteResource | null {
        const previous = this._ownedResource;
        this.spriteAtlas = atlas;
        this.spriteFrame = frame;
        this._ownedResource = next;
        this._currentResPath = resPath;
        this._currentAtlasPath = atlasPath;
        this._isFromAtlas = atlas !== null;
        // 调用方先清空 pending，再归还旧持有。
        return previous;
    }

    private releaseOwnedResources(delaySeconds: number): void {
        const previous = this._ownedResource;
        this._ownedResource = null;
        this._currentResPath = '';
        this._currentAtlasPath = '';
        this._isFromAtlas = false;
        this.returnResource(previous, delaySeconds);
    }

    private returnResource(resource: SpriteResource | null,
        delaySeconds: number = AssetMgr.resourceReleaseDelay): void {
        if (!resource) return;
        try { AssetMgr.releaseRes(resource.key, delaySeconds); }
        catch (error) { console.error(`归还图片资源失败 ${resource.key}:`, error); }
    }

    public getSpriteInfo(): { resPath: string; atlasPath: string; isFromAtlas: boolean } {
        return {
            resPath: this._currentResPath,
            atlasPath: this._currentAtlasPath,
            isFromAtlas: this._isFromAtlas
        };
    }

    /** 不是主要回收时机，仅保留组件最终销毁的现有清理入口。 */
    public onDestroy(): void {
        try {
            this.releaseSprite();
        } finally {
            super.onDestroy();
        }
    }

    /**描边 */
    setStoken(bol: boolean) {
        if (!this.strokMaterial) return
        if (bol) {
            this.customMaterial = this.strokMaterial;
            const enableStrokeOut = this.strokMaterial.getProperty('enableStrokeOut')
            if (enableStrokeOut) {
                const sp = this.getComponent(Sprite)
                if (!sp) return
                const material = this.getMaterialInstance(0)
                if (!material) return
                const imgSize = new Vec2(this.node.getComponent(UITransform).width, this.node.getComponent(UITransform).height)
                // const newSf = new SpriteFrame('strokeOut')
                // newSf.texture = sp.spriteFrame.texture
                const strokeOutPixelNew = material.getProperty('strokeOutPixel') as number
                const sfRect = new Rect(-strokeOutPixelNew, -strokeOutPixelNew, imgSize.x + strokeOutPixelNew * 2, imgSize.y + strokeOutPixelNew * 2)
                sp.spriteFrame.rect = sfRect
                material.setProperty('imgSize', imgSize)
            }
        } else {
            this.customMaterial = null;
        }
    }
}
