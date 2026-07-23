/**
 * ============================================================
 * workLoop.js — 工作循环（第 3 章：增加副作用链表构建）
 * ============================================================
 *
 * 相比第 2 章的新增点：
 *   1. completeWork 中构建 effects list（firstEffect/lastEffect 链）
 *   2. HostComponent 的 completeWork 分首次 vs 更新：
 *      首次(Placement) → 创建 DOM + set props
 *      更新(Update)    → 对比新旧 props，只更新变化的部分
 *   3. HostText 更新时更新 nodeValue
 */

import {
  HostRoot, HostComponent, HostText, FunctionComponent, Fragment,
  Placement, Update, Deletion, ChildDeletion, NoFlags,
  createWorkInProgress,
  appendEffectList, appendSelfToEffectList,
} from './fiber';
import { reconcileChildren } from './reconciler';
import { commitRoot } from './commit';

let workInProgress = null;
let workInProgressRoot = null;

// ==================== 入口 ====================

export function performSyncWorkOnRoot(root) {
  debugger; // 🔴 断点4：performSyncWorkOnRoot — 渲染入口，即将开始 workLoop
  console.log('🔄 performSyncWorkOnRoot 开始');

  const exitStatus = renderRootSync(root);
  const finishedWork = root.current.alternate;
  root.finishedWork = finishedWork;

  console.log('  workLoop 完成, finishedWork:', finishedWork);
  console.log('  effects list 头:', finishedWork?.firstEffect);

  // 打印 effects list 便于调试
  printEffectsList(finishedWork.firstEffect);

  commitRoot(root);
}

// ==================== 准备阶段 ====================

function renderRootSync(root) {
  prepareFreshStack(root);
  workLoopSync();
  return 'completed';
}

function prepareFreshStack(root) {
  debugger; // 🔴 断点5：prepareFreshStack — current → WIP（双缓冲建立）
  workInProgressRoot = root;
  workInProgress = createWorkInProgress(root.current, null);
  console.log('📋 prepareFreshStack: WIP 树从 HostRoot 开始');
}

function workLoopSync() {
  let unitCount = 0;
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
    unitCount++;
  }
  console.log(`  workLoopSync 完成，处理 ${unitCount} 个节点`);
}

// ==================== performUnitOfWork ====================

function performUnitOfWork(unitOfWork) {
  debugger; // 🔴 断点6：performUnitOfWork — 处理单个 Fiber（第1次=HostRoot，后续递归）
  const current = unitOfWork.alternate;
  const next = beginWork(current, unitOfWork);
  unitOfWork.memoizedProps = unitOfWork.pendingProps;

  if (next === null) {
    completeUnitOfWork(unitOfWork);
  } else {
    workInProgress = next;
  }
}

// ==================== beginWork ====================

function beginWork(current, workInProgress) {
  const tagLabel = ['FunctionComponent','?','?','HostRoot','?','HostComponent','HostText','Fragment'][workInProgress.tag] || workInProgress.tag;
  const typeLabel = typeof workInProgress.type === 'function'
    ? workInProgress.type.name || 'Anonymous'
    : (workInProgress.type || '(null)');
  console.log(`  📍 beginWork: ${tagLabel} <${typeLabel}>`);

  switch (workInProgress.tag) {
    case HostRoot: return updateHostRoot(current, workInProgress);
    case HostComponent: return updateHostComponent(current, workInProgress);
    case HostText: return null;
    case FunctionComponent: return updateFunctionComponent(current, workInProgress);
    case Fragment: return updateFragment(current, workInProgress);
    default: return null;
  }
}

function updateHostRoot(current, workInProgress) {
  const nextChildren = workInProgress.pendingProps.children;
  reconcileChildren(workInProgress, nextChildren, true);
  return workInProgress.child;
}
function updateHostComponent(current, workInProgress) {
  const nextChildren = workInProgress.pendingProps.children;
  reconcileChildren(workInProgress, nextChildren, true);
  return workInProgress.child;
}
function updateFunctionComponent(current, workInProgress) {
  const Component = workInProgress.type;
  const children = Component(workInProgress.pendingProps);
  workInProgress.pendingProps = { ...workInProgress.pendingProps, children };
  reconcileChildren(workInProgress, children, true);
  return workInProgress.child;
}
function updateFragment(current, workInProgress) {
  const nextChildren = workInProgress.pendingProps.children;
  reconcileChildren(workInProgress, nextChildren, true);
  return workInProgress.child;
}

// ==================== completeUnitOfWork（★ 构建副作用链表） ====================

function completeUnitOfWork(unitOfWork) {
  let completedWork = unitOfWork;
  do {
    const returnFiber = completedWork.return;
    completeWork(completedWork);

    // ★ 将当前 completedWork 的 effects list 拼接到父 Fiber
    if (returnFiber !== null) {
      appendEffectList(returnFiber, completedWork);

      // ★ 如果当前 Fiber 自己有 flags，把自己加到 effects list 末尾
      appendSelfToEffectList(completedWork);
    }

    const siblingFiber = completedWork.sibling;
    if (siblingFiber !== null) {
      workInProgress = siblingFiber;
      return;
    }
    completedWork = returnFiber;
    workInProgress = completedWork;
  } while (completedWork !== null);
}

// ==================== completeWork（★ 处理首次 vs 更新） ====================

function completeWork(workInProgress) {
  debugger; // 🔴 断点7：completeWork — 自底向上创建/更新 DOM + 构建 effects list
  const tagLabel = ['FunctionComponent','?','?','HostRoot','?','HostComponent','HostText','Fragment'][workInProgress.tag] || workInProgress.tag;
  const typeLabel = typeof workInProgress.type === 'function'
    ? workInProgress.type.name || 'Anonymous'
    : (workInProgress.type || '(null)');
  console.log(`  📍 completeWork: ${tagLabel} <${typeLabel}> flags=${workInProgress.flags.toString(2)}`);

  switch (workInProgress.tag) {
    case HostComponent: {
      const current = workInProgress.alternate;

      if (current !== null && current.stateNode !== null) {
        // ★ 更新路径：DOM 已存在，只更新变化的属性
        updateDOMProperties(
          current.stateNode,
          workInProgress.pendingProps,
          current.memoizedProps
        );
        // 复用已有的 DOM
        workInProgress.stateNode = current.stateNode;
        // 子 DOM 可能在 render 阶段有变化，重新 append
        appendAllChildren(current.stateNode, workInProgress);
      } else {
        // ★ 首次渲染：创建全新的 DOM
        const domElement = document.createElement(workInProgress.type);
        workInProgress.stateNode = domElement;
        updateDOMProperties(domElement, workInProgress.pendingProps, {});
        appendAllChildren(domElement, workInProgress);
      }
      bubbleProperties(workInProgress);
      break;
    }

    case HostText: {
      const current = workInProgress.alternate;
      if (current !== null && current.stateNode !== null) {
        // 更新文本内容
        current.stateNode.nodeValue = workInProgress.pendingProps.nodeValue;
        workInProgress.stateNode = current.stateNode;
      } else {
        workInProgress.stateNode = document.createTextNode(workInProgress.pendingProps.nodeValue);
      }
      bubbleProperties(workInProgress);
      break;
    }

    case FunctionComponent:
    case Fragment:
    case HostRoot:
      bubbleProperties(workInProgress);
      break;
  }
}

// ==================== DOM 属性操作 ====================

function updateDOMProperties(dom, nextProps, prevProps) {
  // 1. 移除旧属性
  for (const key in prevProps) {
    if (key === 'children') continue;
    if (!(key in nextProps)) {
      if (key.startsWith('on')) {
        dom.removeEventListener(key.slice(2).toLowerCase(), prevProps[key]);
      } else if (key === 'style') {
        // 清空 style
        dom.removeAttribute('style');
      } else {
        dom.removeAttribute(key === 'className' ? 'class' : key);
      }
    }
  }

  // 2. 设置新属性
  for (const key in nextProps) {
    if (key === 'children') continue;
    const prev = prevProps[key];
    const next = nextProps[key];

    if (prev === next) continue; // 没变化，跳过

    if (key.startsWith('on')) {
      const eventType = key.slice(2).toLowerCase();
      if (prev) dom.removeEventListener(eventType, prev);
      dom.addEventListener(eventType, next);
      continue;
    }

    if (key === 'style' && typeof next === 'object') {
      Object.assign(dom.style, next);
      continue;
    }

    if (key === 'className') {
      dom.setAttribute('class', next);
      continue;
    }

    if (key === 'htmlFor') {
      dom.setAttribute('for', next);
      continue;
    }

    dom.setAttribute(key, next);
  }
}

// ==================== 递归收集子 DOM ====================

function appendAllChildren(parentDOM, workInProgress) {
  let node = workInProgress.child;
  while (node !== null) {
    if (node.tag === HostComponent || node.tag === HostText) {
      if (node.stateNode && !parentDOM.contains(node.stateNode)) {
        // 只在 DOM 节点还不在父节点中时才 append（避免更新的节点重复插入）
        // 注意：新创建的 Placement 节点在 commit 中会处理插入
        // 这里只处理已有 DOM 的情况
      }
    }
    if (node.child !== null) {
      node = node.child;
      continue;
    }
    while (node.sibling === null && node !== workInProgress) {
      node = node.return;
    }
    if (node === workInProgress) break;
    node = node.sibling;
  }
}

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

// ==================== 调试：打印 effects list ====================

function printEffectsList(firstEffect) {
  if (firstEffect === null || firstEffect === undefined) {
    console.log('  ⚠️ effects list 为空（无副作用）');
    return;
  }
  const nodes = [];
  let effect = firstEffect;
  while (effect !== null && nodes.length < 50) {
    const desc = effect.tag === HostComponent ? `<${effect.type}>`
      : effect.tag === HostText ? `"${effect.pendingProps?.nodeValue}"`
      : effect.tag === HostRoot ? 'HostRoot'
      : effect.tag === FunctionComponent ? `<${effect.type?.name || 'FC'}>`
      : `tag=${effect.tag}`;
    const flagStr = [];
    if (effect.flags & Placement) flagStr.push('Placement');
    if (effect.flags & Update) flagStr.push('Update');
    if (effect.flags & Deletion) flagStr.push('Deletion');
    nodes.push(`${desc}[${flagStr.join(',')}]`);
    effect = effect.nextEffect;
  }
  console.log('  📋 Effects List (commit 遍历顺序):', nodes.join(' → '));
}
