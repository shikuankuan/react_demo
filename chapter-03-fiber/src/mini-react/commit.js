/**
 * ============================================================
 * commit.js — Commit 阶段（第 3 章：副作用链表遍历 + Update/Deletion）
 * ============================================================
 *
 * 第 2 章：递归树遍历，只处理 Placement
 * 第 3 章新增：
 *   1. 使用 effects list（nextEffect 链）O(n) 遍历，无需递归
 *   2. Update  → 更新 DOM 属性（前后 props 对比）
 *   3. Deletion → removeChild + 清理
 *   4. 先处理 Deletion（删除旧 DOM），再 Placement/Update
 */

import {
  HostRoot, HostComponent, HostText,
  Placement, Update, Deletion, ChildDeletion,
  getHostParentFiber,
} from './fiber';

// ==================== commitRoot ====================

export function commitRoot(root) {
  debugger; // 🔴 断点10：commitRoot — DOM 操作入口，effects list 开始遍历
  const finishedWork = root.finishedWork;
  if (finishedWork === null) return;

  console.log('🔨 commitRoot 开始');
  console.log('  effects list 头:', finishedWork.firstEffect);

  // ★ 第 1 步：mutation 阶段 — 遍历副作用链表
  if (finishedWork.firstEffect !== null) {
    commitMutationEffects(finishedWork.firstEffect);
  }

  // ★ 第 2 步：WIP 树变为新的 current
  root.current = finishedWork;

  console.log('🔨 commitRoot 完成，current 已切换');
  console.log('  fiberRoot.current === finishedWork:', root.current === root.finishedWork ? '✅' : '❌');
}

// ==================== commitMutationEffects（副作用链表遍历） ====================

function commitMutationEffects(firstEffect) {
  debugger; // 🔴 断点11：commitMutationEffects — 副作用链表遍历（O(n) 非递归）
  let effect = firstEffect;
  let count = 0;

  while (effect !== null) {
    count++;

    // ── 处理当前节点的副作用 ──
    const flags = effect.flags;

    if (flags & Deletion) {
      console.log(`  🔨 [${count}] Deletion: ${describeFiber(effect)}`);
      commitDeletion(effect);
    }

    if (flags & Placement) {
      console.log(`  🔨 [${count}] Placement: ${describeFiber(effect)}`);
      commitPlacement(effect);
    }

    if (flags & Update) {
      console.log(`  🔨 [${count}] Update: ${describeFiber(effect)}`);
      commitUpdate(effect);
    }

    // ── 处理子节点删除（ChildDeletion） ──
    const deletions = effect.deletions;
    if (deletions !== null) {
      console.log(`  🔨 [${count}] 处理 ${deletions.length} 个被删除的子节点`);
      for (let i = 0; i < deletions.length; i++) {
        commitDeletion(deletions[i]);
      }
    }

    effect = effect.nextEffect;
  }

  console.log(`  commitMutationEffects 完成，处理了 ${count} 个副作用节点`);
}

// ==================== Placement ====================

function commitPlacement(finishedWork) {
  debugger; // 🔴 断点12：commitPlacement — DOM appendChild/insertBefore
  const parentFiber = getHostParentFiber(finishedWork);
  if (parentFiber === null) return;

  const parentDOM = getStateNode(parentFiber);
  if (parentDOM === null) return;

  const dom = getStateNode(finishedWork);
  if (dom === null) return;

  // 找到插入位置（同层的前一个 DOM 节点之后）
  const before = getHostSibling(finishedWork);
  if (before !== null) {
    parentDOM.insertBefore(dom, before);
  } else {
    parentDOM.appendChild(dom);
  }
}

// ==================== Update ====================

function commitUpdate(finishedWork) {
  debugger; // 🔴 断点13：commitUpdate — 对比新旧 props 更新 DOM
  const dom = finishedWork.stateNode;
  if (dom === null || dom.nodeType === Node.TEXT_NODE) return;

  const newProps = finishedWork.memoizedProps;
  const oldProps = finishedWork.alternate?.memoizedProps || {};

  updateDOMProperties(dom, newProps, oldProps);
}

function updateDOMProperties(dom, nextProps, prevProps) {
  // 移除不再存在的属性
  for (const key in prevProps) {
    if (key === 'children') continue;
    if (!(key in nextProps)) {
      if (key.startsWith('on')) {
        dom.removeEventListener(key.slice(2).toLowerCase(), prevProps[key]);
      } else if (key === 'style') {
        dom.removeAttribute('style');
      } else {
        dom.removeAttribute(key === 'className' ? 'class' : key);
      }
    }
  }

  // 设置新的/变化的属性
  for (const key in nextProps) {
    if (key === 'children') continue;
    const prev = prevProps[key];
    const next = nextProps[key];
    if (prev === next) continue;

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

    if (key === 'className') { dom.setAttribute('class', next); continue; }
    if (key === 'htmlFor') { dom.setAttribute('for', next); continue; }

    dom.setAttribute(key, next);
  }
}

// ==================== Deletion ====================

function commitDeletion(fiber) {
  debugger; // 🔴 断点14：commitDeletion — DOM removeChild
  if (fiber === null) return;

  // 递归删除整棵子树
  // 先找到真正的 DOM 节点
  const dom = getStateNode(fiber);

  if (dom !== null && dom.parentNode !== null) {
    dom.parentNode.removeChild(dom);
    console.log(`    🗑️ 已从 DOM 移除: ${describeFiber(fiber)}`);
  } else if (fiber.child !== null) {
    // 当前 fiber 没有直接 DOM（如 FunctionComponent），递归删除子节点
    let child = fiber.child;
    while (child !== null) {
      commitDeletion(child);
      child = child.sibling;
    }
  }
}

// ==================== 辅助 ====================

function getStateNode(fiber) {
  if (fiber === null) return null;
  if (fiber.tag === HostComponent || fiber.tag === HostText) return fiber.stateNode;
  if (fiber.tag === HostRoot) return fiber.stateNode?.containerInfo;
  // 函数组件/Fragment → 向下找第一个 Host 后代
  let child = fiber.child;
  while (child !== null) {
    const node = getStateNode(child);
    if (node !== null) return node;
    child = child.sibling;
  }
  return null;
}

/** 找到同层中后一个已插入的 DOM 节点（用于 insertBefore） */
function getHostSibling(fiber) {
  let sibling = fiber.sibling;
  while (sibling !== null) {
    const dom = getStateNode(sibling);
    if (dom !== null && dom.parentNode !== null) return dom;
    sibling = sibling.sibling;
  }
  return null;
}

function describeFiber(fiber) {
  if (fiber == null) return 'null';
  if (fiber.tag === HostComponent) return `<${fiber.type}>`;
  if (fiber.tag === HostText) return `"${fiber.pendingProps?.nodeValue || fiber.memoizedProps?.nodeValue}"`;
  if (fiber.tag === HostRoot) return 'HostRoot';
  if (fiber.tag === FunctionComponent) return `<${fiber.type?.name || 'FC'}>`;
  return `tag=${fiber.tag}`;
}
