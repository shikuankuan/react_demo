/**
 * ============================================================
 * fiber.js — Fiber 节点 + FiberRoot 的创建
 * ============================================================
 *
 * 这是第 2 章最核心的部分：
 *   1. Fiber 节点的数据结构（简化版）
 *   2. FiberRoot（整个应用根）vs RootFiber（调度树根）
 *   3. 双缓冲：current ↔ workInProgress
 *   4. 副作用标记（flags）
 */

// ==================== WorkTag：Fiber 类型标记 ====================

export const HostRoot = 3;        // 根节点（FiberRoot.current 的 tag）
export const HostComponent = 5;   // 宿主元素（div, span, p…）
export const HostText = 6;        // 文本节点
export const FunctionComponent = 0; // 函数组件
export const Fragment = 7;        // Fragment

// ==================== Flags：副作用标记 ====================

export const NoFlags = 0b00000000000000000000000000;  // 无操作
export const Placement = 0b00000000000000000000000010; // 插入 DOM
export const Update = 0b00000000000000000000000100;     // 更新 DOM
export const Deletion = 0b00000000000000000000001000;   // 删除 DOM
export const ChildDeletion = 0b00000000000000000000010000; // 删除子节点

// ==================== 根据 VNode type 推断 Fiber tag ====================

export function getTagFromVNode(vnode) {
  if (vnode == null) return HostText;
  if (typeof vnode.type === 'string') return HostComponent;
  if (typeof vnode.type === 'function') return FunctionComponent;
  if (vnode.type === Symbol.for('react.fragment')) return Fragment;
  return HostComponent;
}

// ==================== 创建 Fiber 节点 ====================

/**
 * 创建一个新的 Fiber 节点（极简版）
 *
 * Fiber 节点核心字段分为 4 组：
 *   结构: tag, key, type, stateNode, return, child, sibling
 *   状态: pendingProps, memoizedProps, memoizedState, updateQueue
 *   副作用: flags, subtreeFlags, deletions, firstEffect, lastEffect
 *   双缓冲: alternate
 */
export function createFiber(tag, pendingProps, key) {
  return {
    // ---- 结构信息 ----
    tag,                          // Fiber 类型
    key: key || null,
    type: null,                   // 宿主: 'div'; 函数组件: App
    stateNode: null,              // 宿主: DOM节点; 根: FiberRoot

    // ---- 链表指针 ----
    return: null,                 // 父 Fiber
    child: null,                  // 第一个子 Fiber
    sibling: null,                // 下一个兄弟 Fiber
    index: 0,                     // 在兄弟中的索引

    // ---- 状态 ----
    pendingProps: pendingProps || {},
    memoizedProps: null,
    memoizedState: null,          // 函数组件 Hooks 链表（第6章）
    updateQueue: null,            // 更新队列（第5-6章）

    // ---- 副作用 ----
    flags: NoFlags,
    subtreeFlags: NoFlags,
    deletions: null,

    // ---- 双缓冲 ----
    alternate: null,
  };
}

// ==================== 创建 FiberRoot + RootFiber ====================

/**
 * createRoot 的第一步：创建双根结构
 *
 *          FiberRootNode (整个应用容器根)
 *               │
 *               │ current    (FiberRoot → RootFiber 的指针)
 *               ↓
 *          RootFiber (Fiber 调度树的根)
 *               │  stateNode = FiberRootNode
 *               │  tag = HostRoot
 *
 * 首次渲染时：
 *   current 树（空，代表屏幕上的状态）
 *   workInProgress 树（从 RootFiber 开始构建）
 */
export function createFiberRoot(containerInfo) {
  // 1. FiberRootNode — 整个应用全局唯一
  const fiberRoot = {
    containerInfo,                // 真实 DOM 容器 (#root)
    current: null,                // 指向当前屏幕上显示的 RootFiber
    finishedWork: null,           // commit 完成后会指向渲染完成的 WIP 树
    pendingLanes: 0,              // 待处理的优先级（第10章）
    callbackNode: null,           // 调度回调
  };

  // 2. RootFiber — 第一根 Fiber，"调度树的根"
  const rootFiber = createFiber(HostRoot, null, null);
  rootFiber.stateNode = fiberRoot;  // 指回 FiberRootNode

  // 3. 互相关联
  fiberRoot.current = rootFiber;

  return fiberRoot;
}

// ==================== 双缓冲：创建/复用 workInProgress ====================

/**
 * 基于 current Fiber 创建 workInProgress Fiber
 *
 * 首次渲染：alternate === null → 创建全新的 WIP
 * 后续更新：alternate 不为 null → 复用已有 WIP，重置标记
 *
 * current.alternate = workInProgress
 * workInProgress.alternate = current
 *
 * commit 阶段末尾：
 *   fiberRoot.current = finishedWork   (WIP 变为新的 current)
 */
export function createWorkInProgress(current, pendingProps) {
  let workInProgress = current.alternate;

  if (workInProgress === null) {
    // 首次渲染：没有缓存的 WIP，创建新的
    workInProgress = createFiber(current.tag, pendingProps, current.key);
    workInProgress.type = current.type;
    workInProgress.stateNode = current.stateNode;

    // 双向绑定
    current.alternate = workInProgress;
    workInProgress.alternate = current;
  } else {
    // 更新：复用 WIP 节点，重置副作用
    workInProgress.pendingProps = pendingProps;
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;
    workInProgress.child = null;
  }

  // 继承类型信息
  workInProgress.type = current.type;
  workInProgress.stateNode = current.stateNode;

  return workInProgress;
}

// ==================== 辅助 ====================

/** 一直向上找，直到找到 HostComponent 的父 Fiber */
export function getHostParentFiber(fiber) {
  let parent = fiber.return;
  while (parent !== null) {
    if (parent.tag === HostComponent || parent.tag === HostRoot) {
      return parent;
    }
    parent = parent.return;
  }
  return null;
}
