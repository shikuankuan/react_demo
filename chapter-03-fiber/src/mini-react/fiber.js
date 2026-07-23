/**
 * ============================================================
 * fiber.js — Fiber 数据结构（第 3 章：增加副作用链表字段）
 * ============================================================
 *
 * 新增字段（相比第 2 章）：
 *   firstEffect  — 子树中第一个有副作用的 Fiber
 *   lastEffect   — 子树中最后一个有副作用的 Fiber
 *   nextEffect   — effects list 中的下一个（commit 阶段使用）
 */

export const HostRoot = 3;
export const HostComponent = 5;
export const HostText = 6;
export const FunctionComponent = 0;
export const Fragment = 7;

export const NoFlags = 0b00000000000000000000000000;
export const Placement = 0b00000000000000000000000010;
export const Update = 0b00000000000000000000000100;
export const Deletion = 0b00000000000000000000001000;
export const ChildDeletion = 0b00000000000000000000010000;

export function getTagFromVNode(vnode) {
  if (vnode == null) return HostText;
  if (typeof vnode.type === 'string') return HostComponent;
  if (typeof vnode.type === 'function') return FunctionComponent;
  if (vnode.type === Symbol.for('react.fragment')) return Fragment;
  return HostComponent;
}

// ==================== 创建 Fiber ====================

export function createFiber(tag, pendingProps, key) {
  return {
    tag, key: key || null, type: null, stateNode: null,
    return: null, child: null, sibling: null, index: 0,
    pendingProps: pendingProps || {}, memoizedProps: null,
    memoizedState: null, updateQueue: null,
    flags: NoFlags, subtreeFlags: NoFlags, deletions: null,
    // ★ 第 3 章新增：副作用链表
    firstEffect: null,
    lastEffect: null,
    nextEffect: null,
    alternate: null,
  };
}

// ==================== FiberRoot ====================

export function createFiberRoot(containerInfo) {
  const fiberRoot = {
    containerInfo,
    current: null,
    finishedWork: null,
    pendingLanes: 0,
    callbackNode: null,
  };
  const rootFiber = createFiber(HostRoot, null, null);
  rootFiber.stateNode = fiberRoot;
  fiberRoot.current = rootFiber;
  return fiberRoot;
}

// ==================== 双缓冲 ====================

export function createWorkInProgress(current, pendingProps) {
  let workInProgress = current.alternate;
  if (workInProgress === null) {
    workInProgress = createFiber(current.tag, pendingProps, current.key);
    workInProgress.type = current.type;
    workInProgress.stateNode = current.stateNode;
    current.alternate = workInProgress;
    workInProgress.alternate = current;
  } else {
    workInProgress.pendingProps = pendingProps;
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;
    workInProgress.firstEffect = null;
    workInProgress.lastEffect = null;
    workInProgress.nextEffect = null;
    workInProgress.child = null;
  }
  workInProgress.type = current.type;
  workInProgress.stateNode = current.stateNode;
  return workInProgress;
}

// ==================== 副作用链表工具 ====================

/**
 * 将 child 的 effects list 拼接到 parent 的 effects list 末尾
 * 这是 completeWork 的核心操作之一
 */
export function appendEffectList(parent, child) {
  if (child.firstEffect === null) return; // 子节点没有副作用，跳过

  if (parent.firstEffect === null) {
    parent.firstEffect = child.firstEffect;
    parent.lastEffect = child.lastEffect;
  } else {
    // 把子链表拼接到父链表后面
    parent.lastEffect.nextEffect = child.firstEffect;
    parent.lastEffect = child.lastEffect;
  }
}

/**
 * 把当前 fiber 插入到它 effects list 的末尾（如果自己有 flags）
 */
export function appendSelfToEffectList(fiber) {
  if (fiber.flags === NoFlags) return;

  if (fiber.firstEffect === null) {
    // 当前 fiber 是 effects list 中第一个节点
    fiber.firstEffect = fiber;
    fiber.lastEffect = fiber;
  } else {
    // 把自己的 nextEffect 清空（已经是尾节点）
    fiber.nextEffect = null;
    // 拼到最后
    fiber.lastEffect.nextEffect = fiber;
    fiber.lastEffect = fiber;
  }
}

// ==================== 辅助 ====================

export function getHostParentFiber(fiber) {
  let parent = fiber.return;
  while (parent !== null) {
    if (parent.tag === HostComponent || parent.tag === HostRoot) return parent;
    parent = parent.return;
  }
  return null;
}
