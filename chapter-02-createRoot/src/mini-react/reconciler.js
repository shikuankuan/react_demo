/**
 * ============================================================
 * reconciler.js — 协调器（第 2 章：极简版，只负责"创建 Fiber"）
 * ============================================================
 *
 * 本章的 reconciler 只处理首次渲染场景：
 *   - 把 VNode 树转换成 Fiber 树
 *   - 不做 diff（第 4 章展开）
 *   - 直接给每个新 Fiber 打 Placement 标记
 *
 * 方法链：
 *   reconcileChildren(returnFiber, vnodeChildren)
 *     → ChildReconciler(shouldTrackSideEffects=true) 生成 reconcileChildFibers
 *       → reconcileChildFibers → placeSingleChild
 */

import {
  createFiber,
  createWorkInProgress,
  getTagFromVNode,
  HostComponent,
  HostText,
  Placement,
  FunctionComponent,
  Fragment,
} from './fiber';

import { isTextElement, isHostElement, isFunctionComponent, isFragment } from './createElement';

// ==================== 入口：reconcileChildren ====================

/**
 * 将 VNode 子节点协调为 Fiber 子节点链表
 *
 * @param {Fiber} returnFiber       - 父 Fiber
 * @param {VNode|VNode[]} newChild  - 子 VNode
 * @param {boolean} trackSideEffects - 是否追踪副作用（首次为 true）
 */
export function reconcileChildren(returnFiber, newChild, trackSideEffects) {
  // 确定协调模式
  const reconciler = trackSideEffects
    ? ChildReconciler(true)   // 首次渲染：追踪副作用
    : ChildReconciler(false); // 后续 mount 子阶段：不追踪副作用

  if (Array.isArray(newChild)) {
    return reconciler(returnFiber, newChild);
  }
  // 单个子节点也包装为数组统一处理
  return reconciler(returnFiber, [newChild]);
}

// ==================== ChildReconciler 工厂 ====================

function ChildReconciler(shouldTrackSideEffects) {
  /**
   * 协调子节点数组，返回 Fiber 链表头
   */
  function reconcileChildFibers(returnFiber, newChildren) {
    let resultingFirstChild = null;
    let previousNewFiber = null;

    for (let i = 0; i < newChildren.length; i++) {
      const newChild = newChildren[i];
      if (newChild == null) continue; // 跳过 null/undefined

      const newFiber = createChild(returnFiber, newChild);

      if (newFiber === null) continue;

      // 标记副作用
      if (shouldTrackSideEffects) {
        placeSingleChild(newFiber);
      }

      // 构建兄弟链表
      if (previousNewFiber === null) {
        resultingFirstChild = newFiber;
      } else {
        previousNewFiber.sibling = newFiber;
      }
      previousNewFiber = newFiber;
    }

    return resultingFirstChild;
  }

  return reconcileChildFibers;
}

// ==================== 创建子 Fiber ====================

function createChild(returnFiber, newChild) {
  // 文本节点
  if (isTextElement(newChild)) {
    const created = createFiber(HostText, newChild.props, null);
    created.type = newChild.type;
    created.pendingProps = newChild.props;
    created.return = returnFiber;
    return created;
  }

  // 宿主元素
  if (isHostElement(newChild)) {
    const created = createFiber(HostComponent, newChild.props, newChild.key);
    created.type = newChild.type;
    created.return = returnFiber;
    return created;
  }

  // 函数组件
  if (isFunctionComponent(newChild)) {
    const created = createFiber(FunctionComponent, newChild.props, newChild.key);
    created.type = newChild.type;
    created.return = returnFiber;
    return created;
  }

  // Fragment
  if (isFragment(newChild)) {
    const created = createFiber(Fragment, newChild.props, newChild.key);
    created.type = newChild.type;
    created.return = returnFiber;
    return created;
  }

  return null;
}

// ==================== 副作用标记 ====================

/** 给单个子节点标记插入 */
function placeSingleChild(newFiber) {
  newFiber.flags |= Placement;
}
