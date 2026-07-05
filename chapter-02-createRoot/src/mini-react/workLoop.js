/**
 * ============================================================
 * workLoop.js — 工作循环（第 2 章：同步版本）
 * ============================================================
 *
 * 这是 Fiber 架构的心脏，负责驱动整个渲染流程：
 *
 *   performSyncWorkOnRoot(root)
 *     ├── prepareFreshStack(root)     ← 创建 WIP 树，重置工作指针
 *     ├── workLoopSync()              ← 循环执行 performUnitOfWork
 *     │     └── performUnitOfWork(wip)
 *     │           ├── beginWork(wip)  ← "递"阶段：创建子 Fiber
 *     │           └── completeWork(wip)← "归"阶段：创建 DOM
 *     └── commitRoot(root)            ← 提交阶段
 *
 * 深度优先遍历：child → sibling → return
 */

import {
  HostRoot,
  HostComponent,
  HostText,
  FunctionComponent,
  Fragment,
  Placement,
  Update,
  createWorkInProgress,
} from './fiber';

import { reconcileChildren } from './reconciler';
import { commitRoot } from './commit';

// ==================== 全局工作指针 ====================

let workInProgress = null;        // 当前正在处理的 Fiber
let workInProgressRoot = null;    // 当前渲染的 FiberRoot

// ==================== 入口：从 FiberRoot 开始同步渲染 ====================

/**
 * 整个渲染流程的入口
 *   1. 准备 fresh stack（创建 WIP 树）
 *   2. 执行 work loop（beginWork + completeWork）
 *   3. 提交（commit）
 */
export function performSyncWorkOnRoot(root) {
  debugger; // 🔴 断点 5：workLoop 入口 — 整个渲染流水线起点
  const exitStatus = renderRootSync(root);

  console.log('✅ workLoop 完成，exitStatus =', exitStatus);

  // commit 阶段：将 WIP 树挂载到 DOM
  const finishedWork = root.current.alternate;
  root.finishedWork = finishedWork;
  commitRoot(root);

  // 注意：真实的 React 在这里才会把 fiberRoot.current = finishedWork
  console.log('✅ commit 完成，首次渲染结束');
}

// ==================== 准备阶段 ====================

function renderRootSync(root) {
  // 基于 current RootFiber 创建 WIP RootFiber
  prepareFreshStack(root);

  // 开始工作循环
  workLoopSync();

  return 'completed';
}

function prepareFreshStack(root) {
  debugger; // 🔴 断点 6：准备 WIP 树 — current → workInProgress（双缓冲）
  workInProgressRoot = root;

  // 从 FiberRoot.current（RootFiber）创建 workInProgress
  workInProgress = createWorkInProgress(root.current, null);

  console.log('🔄 prepareFreshStack:');
  console.log('  fiberRoot.current =', root.current);
  console.log('  workInProgress    =', workInProgress);
  console.log('  WIP.alternate     =', workInProgress.alternate);
}

// ==================== 工作循环（同步） ====================

function workLoopSync() {
  let unitCount = 0;
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
    unitCount++;
  }
  console.log(`🔄 workLoopSync 完成，共处理 ${unitCount} 个 Fiber 节点`);
}

// ==================== 执行单元工作 ====================

function performUnitOfWork(unitOfWork) {
  debugger; // 🔴 断点 7：每一个 Fiber 的处理 — beginWork + 决定下一步
  const current = unitOfWork.alternate; // 对应的 current Fiber

  // ----- 1. beginWork："递"阶段 -----
  const next = beginWork(current, unitOfWork);

  // 此时 pendingProps 已经"确认"，转移为 memoizedProps
  unitOfWork.memoizedProps = unitOfWork.pendingProps;

  // ----- 2. 决定下一步 -----
  if (next === null) {
    // 没有子节点 → "归"，向上 complete
    completeUnitOfWork(unitOfWork);
  } else {
    // 有子节点 → 继续向下
    workInProgress = next;
  }
}

// ==================== beginWork ====================

/**
 * beginWork 负责：
 *   1. 根据 Fiber.tag 决定如何处理当前节点
 *   2. 调用 reconcileChildren 创建子 Fiber 链表
 *   3. 返回第一个子 Fiber（交给 performUnitOfWork 继续处理）
 */
function beginWork(current, workInProgress) {
  console.log(
    `  📍 beginWork: tag=${workInProgress.tag} type=${workInProgress.type?.name || workInProgress.type || '(null)'}`
  );

  switch (workInProgress.tag) {
    case HostRoot:
      return updateHostRoot(current, workInProgress);
    case HostComponent:
      return updateHostComponent(current, workInProgress);
    case HostText:
      return updateHostText(current, workInProgress);
    case FunctionComponent:
      return updateFunctionComponent(current, workInProgress);
    case Fragment:
      return updateFragment(current, workInProgress);
    default:
      console.error('未知 tag:', workInProgress.tag);
      return null;
  }
}

// ---- 各类型 beginWork 实现 ----

function updateHostRoot(current, workInProgress) {
  // HostRoot 的 pendingProps 存放的是 render() 传入的 VNode
  const nextChildren = workInProgress.pendingProps.children;
  reconcileChildren(workInProgress, nextChildren, true);
  return workInProgress.child;
}

function updateHostComponent(current, workInProgress) {
  const nextChildren = workInProgress.pendingProps.children;
  reconcileChildren(workInProgress, nextChildren, true);
  return workInProgress.child;
}

function updateHostText(current, workInProgress) {
  // 文本节点没有子 Fiber
  return null;
}

function updateFunctionComponent(current, workInProgress) {
  // 执行函数组件，获取子 VNode
  const Component = workInProgress.type;
  const props = workInProgress.pendingProps;
  const children = Component(props);

  // 将组件返回值作为 children
  workInProgress.pendingProps = { ...workInProgress.pendingProps, children };
  reconcileChildren(workInProgress, children, true);
  return workInProgress.child;
}

function updateFragment(current, workInProgress) {
  // Fragment 的 children 就是它的"内容"
  const nextChildren = workInProgress.pendingProps.children;
  reconcileChildren(workInProgress, nextChildren, true);
  return workInProgress.child;
}

// ==================== completeUnitOfWork ====================

function completeUnitOfWork(unitOfWork) {
  let completedWork = unitOfWork;

  do {
    const returnFiber = completedWork.return;
    completeWork(completedWork);

    const siblingFiber = completedWork.sibling;

    if (siblingFiber !== null) {
      // 有兄弟 → 从兄弟继续向下 beginWork
      workInProgress = siblingFiber;
      return;
    }

    // 没有兄弟 → 回到父节点 complete
    completedWork = returnFiber;
    workInProgress = completedWork;
  } while (completedWork !== null);

  // workInProgress === null → 整棵树处理完毕
}

// ==================== completeWork ====================

/**
 * completeWork 负责：
 *   1. 创建/更新真实 DOM 元素（赋值给 stateNode）
 *   2. 将子 DOM 挂载到当前 DOM
 *   3. 收集子树副作用（subtreeFlags）
 *
 * 执行顺序：从叶子到根（自底向上）
 */
function completeWork(workInProgress) {
  console.log(
    `  📍 completeWork: tag=${workInProgress.tag} type=${workInProgress.type?.name || workInProgress.type || '(null)'}`
  );

  switch (workInProgress.tag) {
    case HostComponent: {
      // 1. 创建真实 DOM 元素
      const domElement = document.createElement(workInProgress.type);
      workInProgress.stateNode = domElement;

      // 2. 设置 DOM 属性
      updateDOMProperties(domElement, workInProgress.pendingProps);

      // 3. 将所有子 DOM 挂载到当前 DOM
      appendAllChildren(domElement, workInProgress);
      break;
    }

    case HostText: {
      // 文本节点
      const textNode = document.createTextNode(workInProgress.pendingProps.nodeValue);
      workInProgress.stateNode = textNode;
      break;
    }

    case FunctionComponent: {
      // 函数组件本身没有 DOM，直接透传
      bubbleProperties(workInProgress);
      break;
    }

    case Fragment: {
      // Fragment 的子 DOM 已在 children 的 completeWork 中创建好
      bubbleProperties(workInProgress);
      break;
    }

    case HostRoot: {
      bubbleProperties(workInProgress);
      break;
    }
  }
}

// ==================== completeWork 辅助 ====================

/** 将属性和事件监听设置到 DOM 节点 */
function updateDOMProperties(dom, props) {
  for (const key in props) {
    if (key === 'children') continue;

    if (key.startsWith('on')) {
      const eventType = key.slice(2).toLowerCase();
      dom.addEventListener(eventType, props[key]);
      continue;
    }

    if (key === 'style' && typeof props[key] === 'object') {
      Object.assign(dom.style, props[key]);
      continue;
    }

    if (key === 'className') {
      dom.setAttribute('class', props[key]);
      continue;
    }

    if (key === 'htmlFor') {
      dom.setAttribute('for', props[key]);
      continue;
    }

    dom.setAttribute(key, props[key]);
  }
}

/** 递归收集所有子孙 HostComponent/HostText 的 DOM 节点，append 到 parentDOM */
function appendAllChildren(parentDOM, workInProgress) {
  let node = workInProgress.child;

  while (node !== null) {
    if (node.tag === HostComponent || node.tag === HostText) {
      // 原生节点 → 直接 append
      if (node.stateNode) {
        parentDOM.appendChild(node.stateNode);
      }
    } else if (node.child !== null) {
      // 函数组件/Fragment → 递归进入子节点找真正的 DOM
      node = node.child;
      continue;
    }

    // 走到兄弟
    while (node.sibling === null && node !== workInProgress) {
      node = node.return;
    }
    if (node === workInProgress) break;
    node = node.sibling;
  }
}

/** 从子节点收集 subtreeFlags */
function bubbleProperties(completedWork) {
  let subtreeFlags = 0;
  let child = completedWork.child;

  while (child !== null) {
    subtreeFlags |= child.flags;
    subtreeFlags |= child.subtreeFlags;
    child = child.sibling;
  }

  completedWork.subtreeFlags = subtreeFlags;
}
