/**
 * ============================================================
 * index.js — MiniReact 统一入口（第 2 章）
 * ============================================================
 *
 * 对外暴露：
 *   createRoot(container) → { render(element) }
 *   createElement
 *   Fragment
 *
 * 内部调用链：
 *   createRoot → createFiberRoot → { render(vnode) → updateContainer }
 *     → scheduleUpdateOnFiber → performSyncWorkOnRoot
 *       → beginWork → completeWork → commitRoot
 */

import { createElement, Fragment } from './createElement';
import { createFiberRoot } from './fiber';
import { performSyncWorkOnRoot } from './workLoop';

// ==================== createRoot：React 18 入口 API ====================

/**
 * React 18 风格的 createRoot
 *
 * 与 React 17 的 ReactDOM.render 不同，createRoot 会：
 *   1. 立即创建 FiberRoot + RootFiber 双根结构
 *   2. 返回一个 { render } 对象，render 可被多次调用
 *
 * 这为 Concurrent Mode 中的"可恢复渲染"打下基础。
 */
function createRoot(container) {
  debugger; // 🔴 断点 1：createRoot 入口 — 查看 container、创建双根结构
  if (!container) {
    throw new Error('createRoot: container 不能为空');
  }

  console.log('🏗️ createRoot: 创建 FiberRoot');

  // 1. 创建双根结构
  const root = createFiberRoot(container);

  console.log('  fiberRoot:', root);
  console.log('  RootFiber:', root.current);
  console.log('  container:', container);

  return {
    // 将 fiberRoot 挂在 _internalRoot 上，方便控制台调试
    _internalRoot: root,

    /**
     * render：触发首次渲染或更新
     *
     * @param {VNode} element - JSX 编译产物 <App />
     */
    render(element) {
      debugger; // 🔴 断点 2：root.render() 入口 — 查看传入的 VNode
      console.log('🚀 render: 开始渲染');
      console.log('  传入的 VNode:', element);

      updateContainer(element, root);
    },
  };
}

// ==================== updateContainer ====================

/**
 * 将 VNode 连接到 FiberRoot，并触发调度
 *
 * 这一步是"渲染"和 Fiber 调度系统的桥梁：
 *   1. 将用户传入的 element 放入 HostRoot 的 updateQueue
 *   2. 调用 scheduleUpdateOnFiber 触发工作循环
 */
function updateContainer(element, container) {
  debugger; // 🔴 断点 3：VNode → FiberRoot 的桥梁 — 查看 element 如何存入 HostRoot
  const current = container.current; // RootFiber

  // 将 element 存入 RootFiber 的 pendingProps（简化处理）
  // 真实 React 会用 UpdateQueue 环形链表（第 5 章）
  current.pendingProps = { children: element };

  console.log('📦 updateContainer: 将 element 存入 HostRoot.pendingProps.children');
  console.log('  current.pendingProps:', current.pendingProps);

  // 触发调度
  scheduleUpdateOnFiber(current);
}

// ==================== scheduleUpdateOnFiber ====================

/**
 * 调度更新（简化版）
 *
 * 完整的 scheduleUpdateOnFiber 会：
 *   1. 向上冒泡标记 Lane（第 10 章）
 *   2. 根据 Lane 决定同步/异步渲染（第 9 章）
 *   3. 进入 performSyncWorkOnRoot 或 performConcurrentWorkOnRoot
 *
 * 本章只处理同步模式
 */
function scheduleUpdateOnFiber(fiber) {
  debugger; // 🔴 断点 4：调度入口 — 查看 fiber 树上游走找到 FiberRoot
  console.log('📅 scheduleUpdateOnFiber: 调度同步渲染');

  // 从当前 Fiber 找到 FiberRoot
  const root = markUpdateLaneFromFiberToRoot(fiber);

  // 同步渲染
  performSyncWorkOnRoot(root);
}

/**
 * 向上遍历 Fiber 树，找到 FiberRoot
 * （第 10 章会沿路标记 Lane）
 */
function markUpdateLaneFromFiberToRoot(fiber) {
  let node = fiber;
  while (node.return !== null) {
    node = node.return;
  }
  // node 现在是 HostRoot Fiber，其 stateNode 是 FiberRoot
  return node.stateNode;
}

// ==================== 导出 ====================

const MiniReact = { createElement, Fragment, createRoot };

if (typeof window !== 'undefined') {
  window.MiniReact = MiniReact;
}

export { createElement, Fragment, createRoot };
export default MiniReact;
