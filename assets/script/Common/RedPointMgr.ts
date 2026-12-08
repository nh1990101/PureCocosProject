import { _decorator } from 'cc';
import { RedPoint } from '../Component/RedPoint';
import { BaseMgr } from './BaseMgr';
import { EventManager } from './EventManager';
import { Tools } from './Tools';

const { ccclass } = _decorator;

/** 通用红点注册配置项。 */
export interface RedPointRegisterData {
    rootRed: number;
    /** 向上聚合冒泡的父级红点 ID 列表，顺序由近到远（直接父节点 -> 更上层祖先节点）。 */
    parentReds: number[];
    events: string[];
    callFunc: Function;
    callArea: any;
    params: any[] | null;
    /** addListener / removeListener 共用这一份，避免每次 bind 出新函数。 */
    bound_func: Function;
}

/** 业务红点 ID 枚举模板，可按模块分段扩展。 */
export enum RED_ID {
    NONE = 0,
}

/** 通用红点树管理器：支持叶子检测、事件驱动重算与父子链自动向上聚合。 */
@ccclass('RedPointMgr')
export class RedPointMgr extends BaseMgr {
    protected mapRedData = new Map<number, RedPointData>();
    protected dataList: RedPointRegisterData[] = [];

    /** 绑定界面上的 RedPoint 组件到指定红点 ID，并立即同步当前状态。 */
    public RegisterRedPointId(id: number, redPoint: RedPoint): void {
        const redData = this.getRedPointData(id);
        if (redPoint && redData.red_points.indexOf(redPoint) < 0) {
            redData.red_points.push(redPoint);
        }
        if (redPoint) {
            redPoint.isRed = redData.isRed;
        }
    }

    /** 解除界面红点组件的绑定。 */
    public unregisterRedPointId(id: number, redPoint: RedPoint): void {
        const redData = this.getRedPointData(id);
        redData.red_points = redData.red_points.filter((item) =>
            item !== redPoint
        );
    }

    /** 注册一条业务红点规则，并自动绑定关联事件与父级聚合链。 */
    public registerRedPoint(redId: number, check: () => boolean, events: string[] = [], parentReds: number[] = []): RedPointRegisterData {
        this.unregisterRedPoint(redId);
        const registerData = this.makeRegister(redId, check, events, parentReds);
        this.dataList.push(registerData);
        this.bindRegister(registerData);
        return registerData;
    }

    /** 注销指定红点 ID 的事件监听与规则。 */
    public unregisterRedPoint(redId: number): void {
        const remaining: RedPointRegisterData[] = [];
        for (const item of this.dataList) {
            if (item.rootRed === redId) {
                for (const eventName of item.events) {
                    EventManager.Instance.removeListener(eventName, item.bound_func, this);
                }
            } else {
                remaining.push(item);
            }
        }
        this.dataList = remaining;
    }

    /** 手动触发指定红点重算。 */
    public refreshRedPoint(redId: number): void {
        for (const item of this.dataList) {
            if (item.rootRed === redId) {
                this.updateRedDataFunc(item);
            }
        }
    }

    /** 重新计算当前全部已注册红点。 */
    public refreshAll(): void {
        for (const item of this.dataList) {
            this.updateRedDataFunc(item);
        }
    }

    /** 重新初始化或注销时，解绑全部红点事件监听。 */
    public unRegistorEvent(): void {
        for (const redRegister of this.dataList) {
            for (const eventName of redRegister.events) {
                EventManager.Instance.removeListener(eventName, redRegister.bound_func, this);
            }
        }
    }

    /** 初始化或重建红点关系，按已登记规则重新绑定事件并刷新状态。 */
    public initData(registers: RedPointRegisterData[] = []): void {
        this.unRegistorEvent();
        this.dataList = [];
        for (const redRegister of registers) {
            this.dataList.push(redRegister);
            this.bindRegister(redRegister);
        }
    }

    public getRedPointData(id: number): RedPointData {
        let redData = this.mapRedData.get(id);
        if (!redData) {
            redData = new RedPointData();
            redData.redId = id;
            this.mapRedData.set(id, redData);
        }
        return redData;
    }

    public setParentData(rootData: RedPointData, ids: number[]): void {
        if (ids.length === 0) {
            return;
        }
        const redIds = ids.concat();
        const parentFirst = this.getRedPointData(redIds[0]);
        rootData.parent = parentFirst;
        if (parentFirst.childs.indexOf(rootData) < 0) {
            Tools.insertArr(parentFirst.childs, rootData);
        }

        while (redIds.length > 1) {
            const child = this.getRedPointData(redIds.shift()!);
            const parent = this.getRedPointData(redIds[0]);
            child.parent = parent;
            if (parent.childs.indexOf(child) < 0) {
                Tools.insertArr(parent.childs, child);
            }
        }
    }

    public updateRedDataFunc(data: RedPointRegisterData): void {
        const params = data.params;
        if (params && params.length > 0) {
            for (let i = 0; i < params.length; i++) {
                const redData = this.getRedPointData(data.rootRed + i);
                redData.isRed = Boolean(data.callFunc.apply(data.callArea, [params[i]]));
            }
            return;
        }
        const redData = this.getRedPointData(data.rootRed);
        redData.isRed = Boolean(data.callFunc.apply(data.callArea));
    }

    private bindRegister(redRegister: RedPointRegisterData): void {
        for (const eventName of redRegister.events) {
            EventManager.Instance.addListener(eventName, redRegister.bound_func, this);
        }
        const params = redRegister.params;
        if (params && params.length > 0) {
            for (let i = 0; i < params.length; i++) {
                const redData = this.getRedPointData(redRegister.rootRed + i);
                this.setParentData(redData, redRegister.parentReds);
            }
        } else {
            const redData = this.getRedPointData(redRegister.rootRed);
            this.setParentData(redData, redRegister.parentReds);
        }
        this.updateRedDataFunc(redRegister);
    }

    private makeRegister(redId: number, check: () => boolean, events: string[], parentReds: number[] = []): RedPointRegisterData {
        const data: RedPointRegisterData = {
            rootRed: redId,
            parentReds: parentReds.concat(),
            events: events.concat(),
            callFunc: check,
            callArea: this,
            params: null,
            bound_func: null!,
        };
        data.bound_func = this.updateRedDataFunc.bind(this, data);
        return data;
    }
}

export class RedPointData {
    redId: number = 0;
    parent: RedPointData | null = null;
    red_points: RedPoint[] = [];
    childs: RedPointData[] = [];
    private _isRed = false;

    public updateData(): void {
        if (this.childs.length === 0) {
            return;
        }
        let isRed = false;
        for (const child of this.childs) {
            if (child.isRed) {
                isRed = true;
                break;
            }
        }
        this.isRed = isRed;
    }

    public set isRed(red: boolean) {
        this._isRed = red;
        for (const redPoint of this.red_points) {
            redPoint.isRed = red;
        }
        if (this.parent) {
            this.parent.updateData();
        }
    }

    public get isRed(): boolean {
        return this._isRed;
    }
}
