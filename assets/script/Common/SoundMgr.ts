import { AudioClip, AudioSource, director, Game, game, isValid, Node } from 'cc';
import { ConfigMgr } from '../Config/ConfigMgr';
import type { ISoundData } from '../Config/Typings/SoundData';
import { AssetMgr } from './AssetMgr';
import { BaseMgr } from './BaseMgr';
import type { ManagedResource } from './DelayedAssetCache';
import { GameEvent, SOUND } from './GameEnum';
import { GameUrl } from './GameUrl';
import { SystemSettingMgr } from './SystemSettingMgr';

export interface PlayEffectOptions {
    /** 实际音量为系统音效音量乘以此倍率，范围 0 ~ 1，默认 1。 */
    volumeScale?: number;
    /** 同路径最小触发间隔，默认 60 毫秒，传 0 关闭节流。 */
    minIntervalMs?: number;
}

interface EffectChannelState {
    source: AudioSource;
    resource: ManagedResource<AudioClip> | null;
    volumeScale: number;
    startedAt: number;
}

const bgmReleaseSeconds = 15;
const effectReleaseSeconds = 30;
const effectChannelCount = 8;

/** 管理常驻音源及其持有的资源，设置页与业务共用同一组音量。 */
export class SoundMgr extends BaseMgr {
    /** 按钮未指定自定义音效时，默认播放此 SoundData 配置 ID。 */
    public static defaultButtonClickSound: number = SOUND?.UI_CLICK ?? 0;

    private rootNode: Node | null = null;
    private bgmSource: AudioSource | null = null;
    private currentBgmRes: ManagedResource<AudioClip> | null = null;
    private currentBgmName = '';
    private currentBgmPath = '';
    private currentBgmVolumeScale = 1;
    private loadingBgmPath = '';
    private bgmRequestId = 0;
    private bgmPausedByUser = false;
    private bgmPlayback: 'idle' | 'starting' | 'playing' = 'idle';

    private readonly effectChannels = new Map<AudioSource, EffectChannelState>();
    private readonly lastEffectPlayTime = new Map<string, number>();
    private effectSessionId = 0;
    private effectStartOrder = 0;
    private readonly warnedMissingPaths = new Set<string>();
    private readonly warnedMissingSoundIds = new Set<number>();
    private musicVolume = 1;
    private soundVolume = 1;
    private pausedBySystem = false;
    private gameEventsBound = false;

    public constructor() {
        super();
        this.syncVolumeFromSetting();
    }

    /** 登录初始化与重新注册时，补上生命周期监听并读取最新设置。 */
    public initEvent(): void {
        if (this.gameEventsBound) {
            return;
        }
        this.addEvent(GameEvent.MUSIC_VOLUME_CHANGE, this.applyMusicVolume, this);
        this.addEvent(GameEvent.SOUND_VOLUME_CHANGE, this.applySoundVolume, this);
        game.on(Game.EVENT_HIDE, this.onGameHide, this);
        game.on(Game.EVENT_SHOW, this.onGameShow, this);
        this.gameEventsBound = true;
        this.syncVolumeFromSetting();
    }

    /** 清理本轮绑定，允许管理器在下次注册时重新同步设置。 */
    public unRegistorEvent(): void {
        super.unRegistorEvent();
        this.events.length = 0;
        game.off(Game.EVENT_HIDE, this.onGameHide, this);
        game.off(Game.EVENT_SHOW, this.onGameShow, this);
        this.gameEventsBound = false;
    }

    /** 重置业务会话时保留背景音乐及音量设置。 */
    public resetData(): void {
        this.stopAllEffects();
    }

    /** 按 SoundData 配置 ID 获取所属 group_id，并在当前组背景音乐中随机播放一首循环曲。 */
    public async playBgmById(soundId: number, forceRestart = false): Promise<void> {
        if (!Number.isInteger(soundId) || soundId <= 0) {
            return;
        }
        const soundTable = ConfigMgr.instance?.SoundData;
        if (!(soundTable instanceof Map) || soundTable.size === 0) {
            return;
        }
        const soundCfg = this.resolveBgmConfig(soundTable, soundId);
        if (!soundCfg) {
            if (!this.warnedMissingSoundIds.has(soundId)) {
                this.warnedMissingSoundIds.add(soundId);
                console.warn('缺少音效配置', soundId);
            }
            return;
        }
        const volumeScale = this.normalizeVolumeScale(soundCfg.volume);
        if (volumeScale <= 0) {
            return;
        }
        await this.playBgm(soundCfg.res_path, forceRestart, volumeScale);
    }

    /** 点播循环背景音乐，重复点播会恢复主动暂停的曲目。 */
    public async playBgm(soundName: string, forceRestart = false, volumeScale = 1): Promise<void> {
        const clipPath = this.resolveBgmPath(soundName);
        if (!clipPath) {
            return;
        }
        const nextVolumeScale = this.normalizeVolumeScale(volumeScale);
        // 可听时先确认目标存在，缺少资源的点播应保留当前正在播放的音乐。
        const canPlay = this.musicVolume > 0 && !this.pausedBySystem;
        if (canPlay && (!this.canLoadClip(clipPath) || !this.ensureAudioRoot())) {
            return;
        }
        if (clipPath !== this.currentBgmPath || (forceRestart && !this.currentBgmRes)) {
            this.stopBgm();
            this.currentBgmName = soundName.trim();
            this.currentBgmPath = clipPath;
        } else if (forceRestart && isValid(this.rootNode, true)) {
            // 原播放器可能还在解码。同一音源排队停止再起播，避免重复解码同一 clip。
            this.bgmSource!.stop();
            this.bgmPlayback = 'idle';
        }
        this.currentBgmVolumeScale = nextVolumeScale;
        this.bgmPausedByUser = false;
        if (canPlay) {
            if (this.currentBgmRes && isValid(this.rootNode, true)) {
                this.bgmSource!.volume = this.musicVolume * this.currentBgmVolumeScale;
            }
            await this.startCurrentBgm();
        }
    }

    /** 停止后忘记目标曲目，迟到的加载和前台恢复都不会重新起播。 */
    public stopBgm(): void {
        this.currentBgmName = '';
        this.currentBgmPath = '';
        this.currentBgmVolumeScale = 1;
        this.bgmPausedByUser = false;
        this.clearBgmChannel();
    }

    /** 记住业务主动暂停态，切回前台也保留该状态。 */
    public pauseBgm(): void {
        this.bgmPausedByUser = true;
        this.suspendBgm();
    }

    /** 解除业务暂停，恢复已加载曲目或补上之前跳过的加载。 */
    public resumeBgm(): void {
        this.bgmPausedByUser = false;
        this.restoreCurrentBgm();
    }

    /** 返回当前点播的曲名，包括静音时记住的目标。 */
    public getCurrentBgm(): string {
        return this.currentBgmName;
    }

    /** 优先按音效组随机选择一个变体，也支持按单行 id 点播。 */
    public async playEffectById(soundId: number, options: PlayEffectOptions = {}): Promise<void> {
        if (!Number.isInteger(soundId) || soundId <= 0) {
            return;
        }
        const soundTable = ConfigMgr.instance?.SoundData;
        if (!(soundTable instanceof Map) || soundTable.size === 0) {
            return;
        }
        const soundCfg = this.resolveSoundConfig(soundTable, soundId);
        if (!soundCfg) {
            if (!this.warnedMissingSoundIds.has(soundId)) {
                this.warnedMissingSoundIds.add(soundId);
                console.warn('缺少音效配置', soundId);
            }
            return;
        }
        const playRate = soundCfg.play_rate ?? 1;
        if (!Number.isFinite(playRate) || playRate <= 0) {
            return;
        }
        if (playRate < 1 && Math.random() >= playRate) {
            return;
        }
        const volumeScale = this.normalizeVolumeScale(soundCfg.volume) * this.normalizeVolumeScale(options.volumeScale);
        if (volumeScale <= 0) {
            return;
        }
        await this.playEffect(soundCfg.res_path, { volumeScale, minIntervalMs: options.minIntervalMs });
    }

    /** 先取配置行对应的 group_id，再在同组有效配置中随机抽取一条背景音乐。 */
    private resolveBgmConfig(soundTable: Map<number, ISoundData>, soundId: number): ISoundData | null {
        const directRow = soundTable.get(soundId);
        let groupId = soundId;
        if (directRow && Number.isInteger(directRow.group_id) && directRow.group_id > 0) {
            groupId = directRow.group_id;
        }
        const candidates = this.collectSoundGroupCandidates(soundTable, groupId);
        if (candidates.length === 1) {
            return candidates[0];
        }
        if (candidates.length > 1) {
            return candidates[Math.floor(Math.random() * candidates.length)];
        }
        return directRow ?? null;
    }

    /** 收集指定 group_id 下的有效配置行，优先读取 SoundDataIndex，缺失索引时扫描 SoundData。 */
    private collectSoundGroupCandidates(soundTable: Map<number, ISoundData>, groupId: number): ISoundData[] {
        const candidates: ISoundData[] = [];
        const groupIds = ConfigMgr.instance.SoundDataIndex?.sound_group?.[groupId];
        if (Array.isArray(groupIds) && groupIds.length > 0) {
            for (const id of groupIds) {
                const row = soundTable.get(id);
                if (row) {
                    candidates.push(row);
                }
            }
            return candidates;
        }
        for (const row of soundTable.values()) {
            if (row.group_id === groupId) {
                candidates.push(row);
            }
        }
        return candidates;
    }

    /** 仅在同组有多个有效变体时抽样，空组或失效索引回退到行 id。 */
    private resolveSoundConfig(soundTable: Map<number, ISoundData>, soundId: number): ISoundData | null {
        const groupIds = ConfigMgr.instance.SoundDataIndex?.sound_group?.[soundId];
        if (Array.isArray(groupIds) && groupIds.length > 0) {
            const candidates: ISoundData[] = [];
            for (const id of groupIds) {
                const row = soundTable.get(id);
                if (row) {
                    candidates.push(row);
                }
            }
            if (candidates.length === 1) {
                return candidates[0];
            }
            if (candidates.length > 1) {
                return candidates[Math.floor(Math.random() * candidates.length)];
            }
        }
        return soundTable.get(soundId) ?? null;
    }

    /** 缺省或无效倍率按原音量播放，有效倍率限制在 0 到 1。 */
    private normalizeVolumeScale(value?: number): number {
        if (value === undefined || !Number.isFinite(value)) {
            return 1;
        }
        return Math.min(1, Math.max(0, value));
    }

    /** 点播一次音效，只在资源就绪后占用通道。 */
    public async playEffect(soundName: string, options: PlayEffectOptions = {}): Promise<void> {
        if (this.soundVolume <= 0 || this.pausedBySystem) {
            return;
        }
        const clipPath = this.resolveEffectPath(soundName);
        if (!this.canLoadClip(clipPath) || !this.ensureAudioRoot()) {
            return;
        }
        const now = Date.now();
        const last = this.lastEffectPlayTime.get(clipPath);
        const minInterval = options.minIntervalMs ?? 60;
        if (last !== undefined && now >= last && now - last < minInterval) {
            return;
        }
        this.lastEffectPlayTime.set(clipPath, now);

        const sessionId = this.effectSessionId;
        let pending: ManagedResource<AudioClip> | null = null;
        try {
            pending = await AssetMgr.acquireRes(clipPath, AudioClip);
            // stopAllEffects、静音或切后台都结束原会话，不能把迟到资源交给新通道。
            if (sessionId !== this.effectSessionId || !isValid(this.rootNode, true)) {
                return;
            }
            const channel = this.takeEffectChannel();
            channel.volumeScale = this.normalizeVolumeScale(options.volumeScale);
            this.playClip(channel.source, pending.asset, this.soundVolume * channel.volumeScale);
            channel.resource = pending;
            pending = null;
            // 使用开始顺序区分同一毫秒内发起的多次播放。
            channel.startedAt = ++this.effectStartOrder;
        } catch (error) {
            console.warn('播放音效失败', clipPath, error);
        } finally {
            if (pending) {
                AssetMgr.releaseRes(pending.key, effectReleaseSeconds);
            }
        }
    }

    /** 结束在播和在途的音效，并让下个会话可以立即触发同一路径。 */
    public stopAllEffects(): void {
        this.effectSessionId++;
        this.lastEffectPlayTime.clear();
        for (const channel of this.effectChannels.values()) {
            this.releaseEffect(channel);
        }
    }

    /** 提前加载背景音乐，立即归还使用引用，保留 15 秒闲置缓存。 */
    public async preloadBgm(soundNames: string[]): Promise<void> {
        const paths = soundNames.map(name =>
            this.resolveBgmPath(name)
        );
        await this.preloadPaths(paths, bgmReleaseSeconds);
    }

    /** 提前加载音效，立即归还使用引用，保留 30 秒闲置缓存。 */
    public async preloadEffect(soundNames: string[]): Promise<void> {
        const paths = soundNames.map(name =>
            this.resolveEffectPath(name)
        );
        await this.preloadPaths(paths, effectReleaseSeconds);
    }

    /** 重新读取系统保存的音量，并应用到已占用的通道。 */
    public syncVolumeFromSetting(): void {
        const settings = SystemSettingMgr.getInstance();
        this.applyMusicVolume(settings.getMusicVolume());
        this.applySoundVolume(settings.getSoundVolume());
    }

    /** 由系统设置保存，首次注册事件前也能立即生效。 */
    public setMusicVolume(volume: number): void {
        const settings = SystemSettingMgr.getInstance();
        settings.setMusicVolume(volume);
        this.applyMusicVolume(settings.getMusicVolume());
    }

    /** 由系统设置保存音效音量并同步正在播放的通道。 */
    public setSoundVolume(volume: number): void {
        const settings = SystemSettingMgr.getInstance();
        settings.setSoundVolume(volume);
        this.applySoundVolume(settings.getSoundVolume());
    }

    /** 当前生效的音乐音量。 */
    public getMusicVolume(): number {
        return this.musicVolume;
    }

    /** 当前生效的音效音量。 */
    public getSoundVolume(): number {
        return this.soundVolume;
    }

    /** 将曲名或带前缀的音频路径转换为 remote Bundle 地址。 */
    public resolveBgmPath(soundName: string): string {
        const name = this.relativeClipName(soundName, /^BGM\//i);
        return name ? GameUrl.Sound_Bgm_Url.format(name) : '';
    }

    /** 将音效名转换为 remote Bundle 地址，保留嵌套子目录。 */
    public resolveEffectPath(soundName: string): string {
        const name = this.relativeClipName(soundName, /^EFFECT\//i);
        return name ? GameUrl.Sound_Effect_Url.format(name) : '';
    }

    private relativeClipName(soundName: string, directoryPrefix: RegExp): string {
        const path = soundName.trim().replace(/\\/g, '/').replace(/^\/+/, '');
        const relativeName = path.replace(/^Res\/Sound\//i, '').replace(directoryPrefix, '');
        return relativeName.replace(/\.(mp3|ogg|wav|m4a)$/i, '');
    }

    /** Bundle 就绪前跳过加载，缺少资源时同一路径只提醒一次。 */
    private canLoadClip(clipPath: string): boolean {
        const bundle = AssetMgr.remoteBundle;
        if (!clipPath || !bundle) {
            return false;
        }
        if (typeof bundle.getInfoWithPath === 'function' && !bundle.getInfoWithPath(clipPath, AudioClip)) {
            if (!this.warnedMissingPaths.has(clipPath)) {
                this.warnedMissingPaths.add(clipPath);
                console.warn('缺少音频资源', clipPath);
            }
            return false;
        }
        return true;
    }

    /** 根节点挂在当前场景下，切场景时由引擎迁移整组音源。 */
    private ensureAudioRoot(): boolean {
        if (isValid(this.rootNode, true)) {
            return true;
        }
        if (this.rootNode) {
            this.clearBgmChannel();
            this.stopAllEffects();
            this.effectChannels.clear();
            this.bgmSource = null;
            this.rootNode = null;
        }
        const scene = director.getScene();
        if (!scene) {
            return false;
        }
        const root = new Node('SoundMgrRoot');
        this.bgmSource = this.createSource(root, 'BgmSource', true);
        this.bgmSource.node.on(AudioSource.EventType.STARTED, this.onBgmStarted, this);
        for (let index = 0; index < effectChannelCount; index++) {
            const source = this.createSource(root, 'EffectSource_' + index, false);
            source.node.on(AudioSource.EventType.ENDED, this.onEffectChannelEnded, this);
            this.effectChannels.set(source, { source, resource: null, volumeScale: 1, startedAt: 0 });
        }
        scene.addChild(root);
        director.addPersistRootNode(root);
        this.rootNode = root;
        return true;
    }

    private createSource(root: Node, name: string, loop: boolean): AudioSource {
        const node = new Node(name);
        const source = node.addComponent(AudioSource);
        source.playOnAwake = false;
        source.loop = loop;
        root.addChild(node);
        return source;
    }

    /** 设置或前后台变化后，沿用正常点播入口恢复已记住的曲目。 */
    private restoreCurrentBgm(): void {
        if (!this.bgmPausedByUser && this.currentBgmPath) {
            void this.playBgm(this.currentBgmName, false, this.currentBgmVolumeScale);
        }
    }

    /** 通道和资源路径已经就绪，仅有效请求可以移交自己的资源。 */
    private async startCurrentBgm(): Promise<void> {
        const clipPath = this.currentBgmPath;
        if (this.loadingBgmPath === clipPath) {
            return;
        }
        const source = this.bgmSource!;
        if (this.bgmPlayback === 'starting' || (this.bgmPlayback === 'playing' && source.playing)) {
            return;
        }
        const requestId = ++this.bgmRequestId;
        let pending: ManagedResource<AudioClip> | null = null;
        try {
            let resource = this.currentBgmRes;
            if (!resource) {
                this.loadingBgmPath = clipPath;
                pending = await AssetMgr.acquireRes(clipPath, AudioClip);
                if (requestId !== this.bgmRequestId || !isValid(this.rootNode, true)) {
                    return;
                }
                resource = pending;
            }
            this.bgmPlayback = 'starting';
            this.playClip(source, resource.asset, this.musicVolume * this.currentBgmVolumeScale);
            this.currentBgmRes = resource;
            pending = null;
        } catch (error) {
            if (requestId === this.bgmRequestId) {
                this.clearBgmChannel();
            }
            console.warn('播放背景音乐失败', clipPath, error);
        } finally {
            if (pending) {
                AssetMgr.releaseRes(pending.key, bgmReleaseSeconds);
            }
            if (requestId === this.bgmRequestId) {
                this.loadingBgmPath = '';
            }
        }
    }

    /** 收到引擎的起播确认后，同曲点播可以区分仍在播放和已被平台中断的音源。 */
    private onBgmStarted(source: AudioSource): void {
        if (source === this.bgmSource && this.bgmPlayback === 'starting') {
            this.bgmPlayback = 'playing';
        }
    }

    /** 启动异常时先摘除 clip，由调用方归还尚未移交的引用。 */
    private playClip(source: AudioSource, clip: AudioClip, volume: number): void {
        try {
            source.volume = volume;
            source.clip = clip;
            source.play();
        } catch (error) {
            source.clip = null;
            throw error;
        }
    }

    /** 取消未返回的请求，并暂停已经发给引擎的播放命令（包括等待解码的命令）。 */
    private suspendBgm(): void {
        this.bgmRequestId++;
        this.loadingBgmPath = '';
        if (this.bgmPlayback !== 'idle' && isValid(this.rootNode, true)) {
            this.bgmSource!.pause();
        }
        this.bgmPlayback = 'idle';
    }

    /** 停止、切曲或静音时释放旧引用，分别由调用方决定是否保留目标。 */
    private clearBgmChannel(): void {
        this.bgmRequestId++;
        this.loadingBgmPath = '';
        this.bgmPlayback = 'idle';
        if (this.currentBgmRes) {
            const resource = this.currentBgmRes;
            this.currentBgmRes = null;
            this.releaseClip(this.bgmSource!, resource, bgmReleaseSeconds);
        }
    }

    /** 优先选空闲通道，满员时停止实际开始时间最早的音效。 */
    private takeEffectChannel(): EffectChannelState {
        let oldest: EffectChannelState | null = null;
        for (const channel of this.effectChannels.values()) {
            if (!channel.resource) {
                return channel;
            }
            if (!oldest || channel.startedAt < oldest.startedAt) {
                oldest = channel;
            }
        }
        this.releaseEffect(oldest!);
        return oldest!;
    }

    /** ENDED 由通道节点发出，参数为此次自然播完的 AudioSource。 */
    private onEffectChannelEnded(source: AudioSource): void {
        const channel = this.effectChannels.get(source);
        if (channel) {
            this.releaseEffect(channel);
        }
    }

    private releaseEffect(channel: EffectChannelState): void {
        const resource = channel.resource;
        if (resource) {
            channel.resource = null;
            this.releaseClip(channel.source, resource, effectReleaseSeconds);
        }
    }

    /** 先撤下音源，再归还该通道唯一持有的使用引用。 */
    private releaseClip(source: AudioSource, resource: ManagedResource<AudioClip>, delaySeconds: number): void {
        try {
            if (isValid(this.rootNode, true)) {
                source.stop();
                source.clip = null;
            }
        } finally {
            AssetMgr.releaseRes(resource.key, delaySeconds);
        }
    }

    private async preloadPaths(paths: string[], delaySeconds: number): Promise<void> {
        const requests: Promise<void>[] = [];
        for (const path of new Set(paths)) {
            if (this.canLoadClip(path)) {
                requests.push(this.preloadClip(path, delaySeconds));
            }
        }
        await Promise.all(requests);
    }

    private async preloadClip(path: string, delaySeconds: number): Promise<void> {
        let pending: ManagedResource<AudioClip> | null = null;
        try {
            pending = await AssetMgr.acquireRes(path, AudioClip);
        } catch (error) {
            console.warn('预加载音频失败', path, error);
        } finally {
            if (pending) {
                AssetMgr.releaseRes(pending.key, delaySeconds);
            }
        }
    }

    /** 静音时记住目标，重新开启音量时按当前暂停状态补播。 */
    private applyMusicVolume(volume: number): void {
        if (volume === this.musicVolume) {
            return;
        }
        const wasMuted = this.musicVolume <= 0;
        this.musicVolume = volume;
        if (volume <= 0) {
            this.clearBgmChannel();
        } else if (wasMuted) {
            this.restoreCurrentBgm();
        } else if (this.currentBgmRes && isValid(this.rootNode, true)) {
            this.bgmSource!.volume = volume * this.currentBgmVolumeScale;
        }
    }

    /** 音效静音结束整个会话，其余调节保留每个通道独立的音量倍率。 */
    private applySoundVolume(volume: number): void {
        if (volume === this.soundVolume) {
            return;
        }
        this.soundVolume = volume;
        if (volume <= 0) {
            this.stopAllEffects();
        } else if (isValid(this.rootNode, true)) {
            for (const channel of this.effectChannels.values()) {
                if (channel.resource) {
                    channel.source.volume = volume * channel.volumeScale;
                }
            }
        }
    }

    private onGameHide(): void {
        this.pausedBySystem = true;
        this.suspendBgm();
        this.stopAllEffects();
    }

    private onGameShow(): void {
        this.pausedBySystem = false;
        this.restoreCurrentBgm();
    }
}
