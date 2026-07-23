/**
 * ============================================================
 * reconciler.js — 协调器（第 3 章：支持基本 diff + 更新）
 * ============================================================
 *
 * 第 2 章：只有首次渲染，all Placement
 * 第 3 章新增：
 *   1. single diff — 同类型→复用(WIP,Update)，不同类型→删除+新建(Placement)
 *   2. multi  diff — key 匹配→复用，没匹配到→新建/删除
 *   3. 回收旧 Fiber 的 DOM（stateNode 传递给新 Fiber）
 *   4. deletions 收集 — 向上冒泡到 returnFiber
 */

import {
  createFiber, createWorkInProgress,
  HostComponent, HostText, FunctionComponent, Fragment,
  Placement, Update, Deletion, ChildDeletion,
  getTagFromVNode,
} from './fiber';
import { isTextElement, isHostElement, isFunctionComponent, isFragment } from './createElement';

// ==================== 入口 ====================

export function reconcileChildren(returnFiber, newChild, trackSideEffects) {
  const reconciler = ChildReconciler(trackSideEffects);
  const newChildren = Array.isArray(newChild) ? newChild : [newChild];
  return reconciler(returnFiber, newChildren);
}

// ==================== ChildReconciler 工厂 ====================

function ChildReconciler(shouldTrackSideEffects) {

  /**
   * ★ reconcileChildFibers — 本章核心
   *
   * 与第 2 章的"全部新建"不同，这里根据是否有 current 走不同路径：
   *   有 current → 进入 diff 分支（同 key 同 type → 复用，否则删除+新建）
   *   无 current → 首次渲染，全部新建
   */
  function reconcileChildFibers(returnFiber, newChildren) {
    debugger; // 🔴 断点8：reconcileChildFibers — diff 发生处（首次=全Placement，更新=复用+删除）
    const currentFirstChild = returnFiber.alternate?.child || null;
    let resultingFirstChild = null;
    let previousNewFiber = null;
    let oldFiber = currentFirstChild;

    let newIdx = 0;

    // ─── 第一轮遍历：顺序比较 ───
    for (; oldFiber !== null && newIdx < newChildren.length; newIdx++) {
      const newChild = newChildren[newIdx];
      if (newChild == null) { oldFiber = oldFiber.sibling; continue; }

      if (oldFiber.key === newChild.key) {
        // key 相同
        if (oldFiber.type === newChild.type || isSameType(oldFiber, newChild)) {
          // ★ 类型也相同 → 复用 Fiber
          const newFiber = useFiber(oldFiber, newChild.props);
          newFiber.return = returnFiber;
          if (shouldTrackSideEffects && oldFiber.tag !== HostText) {
            // 标记为 Update（文本节点替换内容也算更新，但简化处理）
          }
          placeChild(newFiber, newIdx);
          if (previousNewFiber === null) {
            resultingFirstChild = newFiber;
          } else {
            previousNewFiber.sibling = newFiber;
          }
          previousNewFiber = newFiber;
          oldFiber = oldFiber.sibling;
        } else {
          // ★ key 同但 type 不同 → 删除旧节点及其所有兄弟
          deleteRemainingChildren(returnFiber, oldFiber);
          break;
        }
      } else {
        // key 不同 → 删除旧节点，尝试下一个旧节点
        deleteChild(returnFiber, oldFiber);
        oldFiber = oldFiber.sibling;
        newIdx--; // 新的 child 还没匹配成功，下一轮重试
        continue;
      }
    }

    // ─── 情况 1：旧节点用完，新 children 还有剩余 → 全部新建 ───
    if (oldFiber === null) {
      for (let i = newIdx; i < newChildren.length; i++) {
        const newChild = newChildren[i];
        if (newChild == null) continue;
        const newFiber = createChildFiber(returnFiber, newChild);
        placeChild(newFiber, i);
        if (previousNewFiber === null) {
          resultingFirstChild = newFiber;
        } else {
          previousNewFiber.sibling = newFiber;
        }
        previousNewFiber = newFiber;
      }
      return resultingFirstChild;
    }

    // ─── 情况 2：新 children 用完，旧节点还有剩余 → 全部删除 ───
    if (newIdx === newChildren.length) {
      deleteRemainingChildren(returnFiber, oldFiber);
      return resultingFirstChild;
    }

    // ─── 情况 3：新旧都有剩余 → Map 匹配 + 移动 ───
    const existingChildren = mapRemainingChildren(returnFiber, oldFiber);

    for (let i = newIdx; i < newChildren.length; i++) {
      const newChild = newChildren[i];
      if (newChild == null) continue;

      const matchedFiber = existingChildren.get(newChild.key === null ? i : newChild.key);

      if (matchedFiber !== undefined) {
        // 找到了
        existingChildren.delete(newChild.key === null ? i : newChild.key);

        if (matchedFiber.type === newChild.type || isSameType(matchedFiber, newChild)) {
          const newFiber = useFiber(matchedFiber, newChild.props);
          newFiber.return = returnFiber;
          placeChild(newFiber, i);
          if (previousNewFiber === null) resultingFirstChild = newFiber;
          else previousNewFiber.sibling = newFiber;
          previousNewFiber = newFiber;
        } else {
          deleteChild(returnFiber, matchedFiber);
          // 新建
          const newFiber = createChildFiber(returnFiber, newChild);
          placeChild(newFiber, i);
          if (previousNewFiber === null) resultingFirstChild = newFiber;
          else previousNewFiber.sibling = newFiber;
          previousNewFiber = newFiber;
        }
      } else {
        // 没找到 → 新建
        const newFiber = createChildFiber(returnFiber, newChild);
        placeChild(newFiber, i);
        if (previousNewFiber === null) resultingFirstChild = newFiber;
        else previousNewFiber.sibling = newFiber;
        previousNewFiber = newFiber;
      }
    }

    // 剩余旧 Fiber → 删除
    existingChildren.forEach((child) => deleteChild(returnFiber, child));

    return resultingFirstChild;
  }

  return reconcileChildFibers;
}

// ==================== useFiber：复用旧 Fiber ====================

/** 复用 oldFiber，创建 WorkInProgress */
function useFiber(oldFiber, pendingProps) {
  debugger; // 🔴 断点9：useFiber — 复用旧 Fiber（更新路径），观察 flags |= Update
  const clone = createWorkInProgress(oldFiber, pendingProps);
  clone.index = 0; // 会在 placeChild 中重新设置
  clone.sibling = null;

  // ★ 如果 props 变了，打 Update 标记
  // 简化：直接标记，实际 React 会在 completeWork 中对比
  if (oldFiber.tag !== HostText) {
    clone.flags |= Update;
  }

  return clone;
}

// ==================== 创建新 Fiber ====================

function createChildFiber(returnFiber, newChild) {
  if (isTextElement(newChild)) {
    const fiber = createFiber(HostText, newChild.props, null);
    fiber.type = newChild.type;
    fiber.return = returnFiber;
    return fiber;
  }
  if (isHostElement(newChild)) {
    const fiber = createFiber(HostComponent, newChild.props, newChild.key);
    fiber.type = newChild.type;
    fiber.return = returnFiber;
    return fiber;
  }
  if (isFunctionComponent(newChild)) {
    const fiber = createFiber(FunctionComponent, newChild.props, newChild.key);
    fiber.type = newChild.type;
    fiber.return = returnFiber;
    return fiber;
  }
  if (isFragment(newChild)) {
    const fiber = createFiber(Fragment, newChild.props, newChild.key);
    fiber.type = newChild.type;
    fiber.return = returnFiber;
    return fiber;
  }
  return null;
}

// ==================== 删除操作 ====================

/** 标记单个子 Fiber 为删除 */
function deleteChild(returnFiber, childToDelete) {
  const deletions = returnFiber.deletions;
  if (deletions === null) {
    returnFiber.deletions = [childToDelete];
    returnFiber.flags |= ChildDeletion;
  } else {
    deletions.push(childToDelete);
  }
}

/** 删除从 currentFirstChild 开始的所有兄弟 */
function deleteRemainingChildren(returnFiber, currentFirstChild) {
  let child = currentFirstChild;
  while (child !== null) {
    deleteChild(returnFiber, child);
    child = child.sibling;
  }
}

// ==================== 构建剩余 oldFiber 的 Map ====================

function mapRemainingChildren(returnFiber, currentFirstChild) {
  const existingChildren = new Map();
  let existingChild = currentFirstChild;
  while (existingChild !== null) {
    const key = existingChild.key !== null ? existingChild.key : existingChild.index;
    existingChildren.set(key, existingChild);
    existingChild = existingChild.sibling;
  }
  return existingChildren;
}

// ==================== placeChild：标记 Placement ====================

function placeChild(newFiber, newIndex) {
  newFiber.index = newIndex;
  const current = newFiber.alternate;
  if (current !== null) {
    const oldIndex = current.index;
    if (oldIndex < newIndex) {
      // 位置后移 → 不需要移动
    } else {
      // 位置前移或原地 → 真正 diff 中要看 lastPlacedIndex，这里简化标记
      // 实际 React 会用 lastPlacedIndex 精确判断，本章简化
    }
  } else {
    // 新建 → 标记 Placement
    newFiber.flags |= Placement;
  }
}

// ==================== 辅助 ====================

function isSameType(oldFiber, newChild) {
  if (isTextElement(newChild) && oldFiber.tag === HostText) return true;
  if (isHostElement(newChild) && oldFiber.tag === HostComponent) return true;
  if (isFunctionComponent(newChild) && oldFiber.tag === FunctionComponent) return true;
  if (isFragment(newChild) && oldFiber.tag === Fragment) return true;
  return false;
}
