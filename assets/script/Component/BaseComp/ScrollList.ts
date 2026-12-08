import { _decorator, CCFloat, EventTouch, isValid, Layout, Node, Prefab, UITransform, Vec2 } from 'cc';
import { BaseRenderCell } from '../BaseRenderCell';
import { AssetMgr } from '../../Common/AssetMgr';
import { EdgeResistScrollView } from './EdgeResistScrollView';
const { ccclass, property } = _decorator;
/**横向排布拖动*/
export const SCROLL_HORIZONTAL: number = 1;
/**竖向排布拖动*/
export const SCROLL_VERTICAL: number = 2;
@ccclass('ScrollList')
export class ScrollList extends EdgeResistScrollView {

    /**item子节点预制体*/
    @property({ type: Prefab, tooltip: "item子节点预制体" })
    itemPrefab: Prefab = null;

    @property({ type: CCFloat, tooltip: "上下左右的元素位置偏移值" })
    offSetPos: number = 0;

    /**单条记录高度*/
    private _itemSize: number;

    /** 异高或异宽列表各项之前的尺寸总和，末项为全部条目的尺寸总和。 */
    private itemOffsets: number[] | null = null;
    private smallestItemSize = 0;

    /**需要多少个记录组件 在可视范围内+2条*/
    private _numItem: number = 0;

    private _itemArr: Array<Node> = [];

    /**可见节点按数据顺序排列，首节点绑定的数据下标*/
    private _firstIndex = 0;
    private _viewNode: Node = null;
    private _viewSize = -1;

    /**数据源*/
    private _dataArr: any[];

    /**滚动方向*/
    private _direction: number = 0;

    /**间隙 0=开始边框，1=结束边框，2=间隙*/
    private _gapNum: number[];

    /**item组件类型*/
    private _itemClass: new () => BaseRenderCell;

    /**选中回调 */
    private _selectFunc: Function;

    /**当前选中的数据索引（不是视觉索引）*/
    private _selectedDataIndex: number = -1;

    /**当前选中的数据项*/
    private _selectedData: any = null;
    /**是否自动居中（内容在滚动方向上小于容器时生效）*/
    private _isAutoCenter: boolean;

    /**内容居中时，元素在滚动方向上的额外偏移*/
    private _centerOffSet: number = 0;

    /**子节点刷新绑定事件，或者使用item继承的模式*/
    public onItemRender: Function;

    /**选中后是否自动滚动到选中项 */
    autoScrollToSelected: boolean = false;

    /**初始化列表后是否自动选中第一个元素 */
    autoSelectIndex = -1;


    pools: Node[] = []

    public onEnable() {
        this.watchView();
        this.onViewSizeChanged();
        super.onEnable();
    }

    start() {
        super.start();
        this.node.on('scrolling', this.scrollCheck, this);
    }

    onDestroy() {
        // 节点树销毁时子节点 view 会先于本组件完成销毁，仅对仍有效的节点退订事件。
        if (isValid(this._viewNode)) {
            this._viewNode.off(Node.EventType.SIZE_CHANGED, this.onViewSizeChanged, this);
        }
        this._viewNode = null;
        this.node.off('scrolling', this.scrollCheck, this);
        // 滑出可视区后脱离父节点的缓存项不会随节点树自动销毁，这里一并释放。
        for (const node of this.pools) {
            if (isValid(node, true) && !node.parent) {
                node.destroy();
            }
        }
        this.pools.length = 0;
    }

    private watchView() {
        const viewNode = this.view?.node ?? null;
        if (viewNode === this._viewNode) {
            return;
        }
        if (isValid(this._viewNode)) {
            this._viewNode.off(Node.EventType.SIZE_CHANGED, this.onViewSizeChanged, this);
        }
        if (isValid(viewNode, true)) {
            viewNode.on(Node.EventType.SIZE_CHANGED, this.onViewSizeChanged, this);
            this._viewNode = viewNode;
        } else {
            this._viewNode = null;
        }
    }

    private onViewSizeChanged() {
        const view = this.view;
        if (this._dataArr && view && this._viewSize !== (this._direction === SCROLL_HORIZONTAL ? view.width : view.height)) {
            this.layoutList(false);
        }
    }

    /**设置数据
     * @param itemClass : item组件类型
     * @param dataArr : 数据源
     * @param direction : 滚动方向，默认上下
     * @param gap : [开始边框距离，结束边框距离，每个之间空隙]
    */
    public setDataList(itemClass: new () => BaseRenderCell, dataArr: any[], direction: number = SCROLL_VERTICAL, gap?: number[], isAutoCenter: boolean = true) {
        this.restorePrefabItemSize();
        this.configureLayout(direction, gap, isAutoCenter);
        this._itemClass = itemClass;
        this._dataArr = dataArr;
        this._selectedDataIndex = -1;
        this._selectedData = null;
        this.layoutList(true);
    }

    /** 滚回列表起点，并让可见格子同步首屏数据。 */
    public resetScroll(): void {
        if (!this._dataArr) {
            return;
        }
        this.stopAutoScroll();
        this.scrollToOffset(new Vec2(0, 0), 0);
        this.refreshWindow(false, false);
    }

    /** 清除历史选中，再按列表配置选中默认项。 */
    public resetSelection(): void {
        this.clearAllSelection();
        this._selectedDataIndex = -1;
        this._selectedData = null;
        this.resetScroll();
        if (this._dataArr && this.autoSelectIndex >= 0 && this.autoSelectIndex < this._dataArr.length) {
            this.setSelectedIndex(this.autoSelectIndex, false);
        }
    }

    public setSelectFunc(selectFunc: Function) {
        this._selectFunc = selectFunc;
    }

    private configureLayout(direction?: number, gap?: number[], autoCenter?: boolean) {
        const layout = this.content.getComponent(Layout);
        const axis = direction ?? (layout ? layout.type : (this.horizontal ? SCROLL_HORIZONTAL : SCROLL_VERTICAL));
        const vertical = axis === SCROLL_VERTICAL;
        if (this._direction !== axis) {
            this._itemSize = 0;
            this._viewSize = -1;
        }
        this._direction = vertical ? SCROLL_VERTICAL : SCROLL_HORIZONTAL;
        this._gapNum = gap ?? [];
        if (!gap && layout) {
            this._gapNum = vertical
                ? [layout.paddingTop, layout.paddingBottom, layout.spacingY]
                : [layout.paddingLeft, layout.paddingRight, layout.spacingX];
        }
        this._isAutoCenter = autoCenter ?? !!(layout && (layout.alignHorizontal || layout.alignVertical));
        if (layout) {
            layout.enabled = false;
        }
    }

    /** itemSizes 可按数据顺序指定各项在滚动方向上的尺寸。 */
    updateList(dataArr: any[], itemClass?: new () => BaseRenderCell, itemSizes?: readonly number[]) {
        if (!this._direction) {
            this.configureLayout();
        }
        if (itemSizes) {
            if (itemSizes.length !== dataArr.length) {
                throw new Error('ScrollList 的条目尺寸数量必须与数据数量相同');
            }
            const offsets = [0];
            let smallest = Infinity;
            for (const size of itemSizes) {
                if (!Number.isFinite(size) || size <= 0) {
                    throw new Error('ScrollList 的条目尺寸必须是正数');
                }
                offsets.push(offsets[offsets.length - 1] + size);
                smallest = Math.min(smallest, size);
            }
            this.itemOffsets = offsets;
            this.smallestItemSize = smallest;
        } else {
            this.restorePrefabItemSize();
        }
        if (itemClass) {
            this._itemClass = itemClass;
        }
        if (this._selectedDataIndex >= 0 && dataArr[this._selectedDataIndex] !== this._selectedData) {
            const newIndex = dataArr.indexOf(this._selectedData);
            if (newIndex >= 0) {
                this._selectedDataIndex = newIndex;
            } else if (this._selectedDataIndex >= dataArr.length) {
                this._selectedDataIndex = -1;
            }
            this._selectedData = this._selectedDataIndex >= 0 ? dataArr[this._selectedDataIndex] : null;
        }
        this._dataArr = dataArr;
        this.layoutList(true);
    }

    /** 退出逐项尺寸模式时，复用中的节点和回收的节点都要恢复原滚动轴的尺寸。 */
    private restorePrefabItemSize(): void {
        if (!this.itemOffsets) {
            return;
        }
        const axis = this._direction === SCROLL_HORIZONTAL ? 'width' : 'height';
        const prefabSize = this.itemPrefab.data.getComponent(UITransform)[axis];
        for (const node of [...this._itemArr, ...this.pools]) {
            node.getComponent(UITransform)[axis] = prefabSize;
        }
        this.itemOffsets = null;
    }

    private createCell() {
        const pooled = this.pools.pop();
        const node = pooled ?? AssetMgr.createPrefabFromPoolByPrefab(this.itemPrefab, this._itemClass);
        node.parent = this.content;
        if (!pooled && this._selectFunc) {
            this.addItemClickHandler(node);
        }
        return node;
    }

    private layoutList(refreshData: boolean) {
        this.watchView();
        const view = this.view;
        if (!view) {
            return;
        }
        const horizontal = this._direction === SCROLL_HORIZONTAL;
        if (!this.itemOffsets && !this._itemSize) {
            const sample = AssetMgr.createPrefabFromPoolByPrefab(this.itemPrefab);
            const transform = sample.getComponent(UITransform);
            this._itemSize = horizontal ? transform.width : transform.height;
            AssetMgr.removeNode(sample);
        }

        const [start = 0, end = 0, spacing = 0] = this._gapNum;
        const count = this._dataArr.length;
        const itemsSize = this.itemOffsets ? this.itemOffsets[count] : count * this._itemSize;
        const span = itemsSize + Math.max(0, count - 1) * spacing;
        const contentSize = start + span + end;
        const viewSize = horizontal ? view.width : view.height;
        const centered = this._isAutoCenter && contentSize <= viewSize;
        // 条目位置已计入起始边距，居中时让首尾元素到视口两端等距。
        this._centerOffSet = centered ? (viewSize - span) / 2 - start : 0;

        const content = this.content.getComponent(UITransform);
        const oldSize = horizontal ? content.width : content.height;
        const hadView = this._viewSize >= 0;
        const resized = hadView && this._viewSize !== viewSize;
        // 视口改变时保留原来从首端滚过的距离，列表缩短时限制在新的范围内。
        const position = this.content.position;
        const oldOffset = horizontal
            ? -this._viewSize * view.anchorX - (position.x - oldSize * content.anchorX)
            : position.y + oldSize * (1 - content.anchorY) - this._viewSize * (1 - view.anchorY);
        const geometryChanged = this._viewSize !== viewSize || oldSize !== contentSize;
        this._viewSize = viewSize;
        if (horizontal) {
            content.width = contentSize;
        } else {
            content.height = contentSize;
        }
        if (centered || resized || (this.itemOffsets && geometryChanged)) {
            const offset = hadView ? Math.max(0, Math.min(oldOffset, contentSize - viewSize)) : 0;
            const { x, y, z } = this.content.position;
            if (horizontal) {
                this.content.setPosition(contentSize * content.anchorX - viewSize * view.anchorX - offset, y, z);
            } else {
                this.content.setPosition(x, viewSize * (1 - view.anchorY) - contentSize * (1 - content.anchorY) + offset, z);
            }
        }
        if (geometryChanged) {
            // 手牌等界面关闭了滚动组件，刷新数据时也要同步引擎边界。
            this._calculateBoundary();
        }

        const stride = (this.itemOffsets ? this.smallestItemSize : this._itemSize) + spacing;
        const overlap = Math.max(0, -spacing);
        this._numItem = stride > 0 ? Math.min(count, Math.ceil((viewSize + overlap) / stride) + 2) : count;
        this.refreshWindow(refreshData, true);
        if (refreshData && this.autoSelectIndex >= 0 && this._selectedDataIndex === -1 && this.autoSelectIndex < count) {
            this.setSelectedIndex(this.autoSelectIndex, this.autoScrollToSelected);
        }
    }

    public getItem(idx: number) {
        return this._itemArr[idx]
    }
    // 为列表项添加点击处理
    private addItemClickHandler(item: Node) {
        item.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            if (event) {
                event.propagationImmediateStopped = true;
            }
            const cell = item.getComponent(BaseRenderCell);
            if (cell && cell.getData()) {
                const data = cell.getData();
                const dataIndex = this._dataArr.indexOf(data);
                if (dataIndex !== -1) {
                    this.setSelectedIndex(dataIndex, this.autoScrollToSelected);
                }
            }
        });
    }

    // 设置选中项
    setSelectedIndex(index: number, scrollToItem: boolean = this.autoScrollToSelected) {
        // 验证索引有效性
        if (index < 0 || index >= this._dataArr.length) {
            console.warn(`Invalid index: ${index}, data length: ${this._dataArr ? this._dataArr.length : 0}`);
            return;
        }

        // // 如果已经是选中状态，不再处理
        // if (this._selectedDataIndex === index) return;

        // 取消之前所有项的选中状态
        this.clearAllSelection();

        // 设置新选中项
        this._selectedDataIndex = index;
        this._selectedData = this._dataArr[index];

        // 更新当前可见项的选中状态
        this.updateVisibleSelection();

        if (this._selectFunc) {
            this._selectFunc(this._selectedData, index);
        }

        // 如果需要滚动到选中项
        if (scrollToItem) {
            this.scroll2Index(index);
        }
    }

    /**清除所有项的选中状态*/
    private clearAllSelection() {
        for (let i = 0; i < this._itemArr.length; i++) {
            const cell = this._itemArr[i].getComponent(BaseRenderCell);
            if (cell) {
                cell.setSelected(false);
            }
        }
    }

    /**更新当前可见项的选中状态*/
    private updateVisibleSelection() {
        for (let i = 0; i < this._itemArr.length; i++) {
            const cell = this._itemArr[i].getComponent(BaseRenderCell);
            cell?.setSelected(this._firstIndex + i === this._selectedDataIndex);
        }
    }

    private scrollCheck() {
        if (this._dataArr) {
            this.refreshWindow(false, false);
        }
    }

    private refreshWindow(refreshData: boolean, layoutChanged: boolean) {
        const offset = this.getScrollOffset();
        const distance = this._direction === SCROLL_HORIZONTAL ? -offset.x : offset.y;
        const [start = 0, , spacing = 0] = this._gapNum;
        const overlap = Math.max(0, -spacing);
        const index = this.findFirstItem(distance - start - overlap, spacing);
        const first = Math.max(0, Math.min(index, this._dataArr.length - this._numItem));
        if (!refreshData && !layoutChanged && first === this._firstIndex) {
            return;
        }

        const oldFirst = this._firstIndex;
        const oldItems = this._itemArr;
        const end = first + this._numItem;
        // 保留两个可见区间重叠的节点，滚动或视口改变时只给新进入的项绑定数据。
        const reusable = oldItems.filter((_, i) => oldFirst + i < first || oldFirst + i >= end);
        const items: Node[] = [];
        for (let i = first; i < end; i++) {
            const existing = oldItems[i - oldFirst];
            const node = existing ?? reusable.pop() ?? this.createCell();
            items.push(node);
            if (refreshData || !existing) {
                // 从公共对象池取出的格子可能仍是隐藏状态，绑定可见数据时恢复显示。
                node.active = true;
                this.itemRender(node, i);
            } else if (layoutChanged) {
                this.setPos(node, i);
            }
        }
        for (const node of reusable) {
            node.removeFromParent();
            this.pools.push(node);
        }
        this._firstIndex = first;
        this._itemArr = items;
    }

    /**刷新单项*/
    private itemRender(node: Node, newIndex: number) {
        const item = node.getComponent(BaseRenderCell);
        if (this.onItemRender) {
            this.onItemRender(node, newIndex);
        } else {
            item?.setData(this._dataArr[newIndex]);
        }
        if (!this.onItemRender || this._selectedDataIndex >= 0) {
            item?.setSelected(newIndex === this._selectedDataIndex);
        }
        this.setPos(node, newIndex);
    }

    /**设置坐标*/
    private setPos(node: Node, index: number) {
        const content = this.content.getComponent(UITransform);
        const item = node.getComponent(UITransform);
        const size = this.itemOffsets ? this.itemOffsets[index + 1] - this.itemOffsets[index] : this._itemSize;
        const pos = this.getItemStart(index) + size / 2 + this._centerOffSet;
        if (this._direction == SCROLL_HORIZONTAL) {
            if (this.itemOffsets) {
                item.width = size;
            }
            const x = pos - content.width * content.anchorX + (item.anchorX - 0.5) * item.width;
            node.setPosition(x, this.offSetPos);
        }
        else {
            if (this.itemOffsets) {
                item.height = size;
            }
            const y = content.height * (1 - content.anchorY) - pos + (item.anchorY - 0.5) * item.height;
            node.setPosition(this.offSetPos, y);
        }
    }

    /** 找到滚动起点所在的条目，异高列表按累计长度二分定位。 */
    private findFirstItem(distance: number, spacing: number): number {
        if (!this.itemOffsets) {
            const stride = this._itemSize + spacing;
            return stride > 0 ? Math.floor(distance / stride) : 0;
        }
        if (this.smallestItemSize + spacing <= 0) {
            return 0;
        }
        let first = 0;
        let end = this._dataArr.length;
        while (first + 1 < end) {
            const middle = Math.floor((first + end) / 2);
            if (this.itemOffsets[middle] + middle * spacing <= distance) {
                first = middle;
            } else {
                end = middle;
            }
        }
        return first;
    }

    /** 从内容起边到指定条目起边的距离，包含首端留白和项间距。 */
    private getItemStart(index: number): number {
        const [start = 0, , spacing = 0] = this._gapNum;
        const precedingSize = this.itemOffsets ? this.itemOffsets[index] : index * this._itemSize;
        return start + precedingSize + index * spacing;
    }

    /** 将指定数据项滚动到视口起边。 */
    public scroll2Index(index: number) {
        this.stopAutoScroll();
        if (!this._dataArr?.length) {
            return;
        }
        index = Math.max(0, index);
        if (this.itemOffsets) {
            index = Math.min(index, this._dataArr.length - 1);
        }

        /**设置滚动坐标*/
        const pos = this.getItemStart(index);
        let ve = new Vec2(0, pos);
        if (this._direction == SCROLL_HORIZONTAL) {
            ve = new Vec2(pos, 0);
        }
        this.scrollToOffset(ve, 0.5);//滚动

    }
    public setSelectIdx(idx: number) {
        this.scroll2Index(idx);
    }

    getSelectItem(): BaseRenderCell {
        if (this._selectedDataIndex !== -1) {
            // 查找当前显示项中是否有选中的项
            for (let i = 0; i < this._itemArr.length; i++) {
                const cell = this._itemArr[i].getComponent(BaseRenderCell);
                if (cell && cell.getData() === this._selectedData) {
                    return cell;
                }
            }
        }
        return null;
    }

    get selectIndex(): number {
        return this._selectedDataIndex;
    }

    get selectedData(): any {
        return this._selectedData;
    }

    getDatas(): any[] {
        return this._dataArr;
    }
}


