/**
 * ============================================================
 * commit.js — Commit 阶段（第 2 章：只实现 mutation 子阶段）
 * ============================================================
 *
 * Commit 阶段是 Fiber 架构中"不可中断"的部分，负责将
 * workInProgress 树映射到真实 DOM 上。
 *
 * 完整 Commit 三阶段（本章只做 mutation）：
 *
 *   commitRoot(root)
 *     ├── commitBeforeMutationEffects()  // 类组件 getSnapshotBeforeUpdate
 *     ├── commitMutationEffects()        // ★ 本章核心：DOM 增/删/改
 *     └── commitLayoutEffects()          // useLayoutEffect / componentDidMount
 *
 * mutation 阶段执行的操作：
 *   - Placement: 将新 DOM 插入父容器
 *   - Update:    更新 DOM 属性
 *   - Deletion:  删除 DOM 节点
 *
 * 执行顺序：从子到父（先处理叶子节点再处理父节点）
 */

import {
  HostRoot,
  HostComponent,
  HostText,
  Placement,
  getHostParentFiber,
} from './fiber';

import { isHostElement } from './createElement';

// ==================== commitRoot ====================

export function commitRoot(root) {
  debugger; // 🔴 断点 8：Commit 入口 — 所有 DOM 实际插入开始
  const finishedWork = root.finishedWork;
  if (finishedWork === null) return;

  console.log('🔨 commitRoot 开始');

  // 如果根有副作用，在 mutation 阶段之前处理
  // （真实的 React 有更精细的副作用链表遍历）

  // mutation 阶段 — 从根开始递归处理
  commitMutationEffects(finishedWork);

  // commit 完成后，WIP 树变为新的 current 树
  root.current = finishedWork;

  console.log('🔨 commitRoot 结束，fiberRoot.current 已更新');
}

// ==================== commitMutationEffects ====================

function commitMutationEffects(finishedWork) {
  // 深度优先遍历 Fiber 树，找到有 Placement flag 的节点
  commitMutationEffectsOnFiber(finishedWork);
}

function commitMutationEffectsOnFiber(fiber) {
  // 先处理子节点（从叶子到根）
  let child = fiber.child;
  while (child !== null) {
    commitMutationEffectsOnFiber(child);
    child = child.sibling;
  }

  // 检查当前 Fiber 的 flags
  const flags = fiber.flags;

  if (flags & Placement) {
    console.log(`  🔨 Placement: ${describeFiber(fiber)}`);
    commitPlacement(fiber);
    fiber.flags &= ~Placement; // 清除已处理的 flag
  }
}

// ==================== Placement：插入 DOM ====================

function commitPlacement(finishedWork) {
  debugger; // 🔴 断点 9：单个 DOM 节点插入 — 查看父/子 DOM 和插入操作
  // 找到宿主父 Fiber（跳过函数组件和 Fragment）
  const parentFiber = getHostParentFiber(finishedWork);
  if (parentFiber === null) return;

  // 父 Fiber 的 stateNode 就是父 DOM
  const parentDOM = getStateNode(parentFiber);

  if (parentDOM === null) return;

  // 当前 Fiber 对应的 DOM
  const dom = getStateNode(finishedWork);
  if (dom === null) return;

  parentDOM.appendChild(dom);
}

// ==================== 辅助 ====================

/** 获取 Fiber 对应的真实 DOM */
function getStateNode(fiber) {
  if (fiber === null) return null;

  // HostComponent / HostText → stateNode 就是 DOM
  if (fiber.tag === HostComponent || fiber.tag === HostText) {
    return fiber.stateNode;
  }

  // HostRoot → stateNode 是 FiberRoot，取其 containerInfo
  if (fiber.tag === HostRoot) {
    return fiber.stateNode?.containerInfo;
  }

  // 函数组件 / Fragment → 向下找第一个 Host 后代
  let child = fiber.child;
  while (child !== null) {
    const node = getStateNode(child);
    if (node !== null) return node;
    child = child.sibling;
  }

  return null;
}

/** 可读的 Fiber 描述 */
function describeFiber(fiber) {
  if (fiber.tag === HostComponent) return `<${fiber.type}>`;
  if (fiber.tag === HostText) return `"${fiber.pendingProps?.nodeValue}"`;
  if (fiber.tag === HostRoot) return 'HostRoot';
  if (fiber.tag === FunctionComponent) {
    return `<${fiber.type?.name || 'Anonymous'}> (函数组件)`;
  }
  return `tag=${fiber.tag}`;
}
