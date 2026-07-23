/**
 * index.js — MiniReact 统一入口（第 3 章）
 */
import { createElement, Fragment } from './createElement';
import { createFiberRoot } from './fiber';
import { performSyncWorkOnRoot } from './workLoop';

function createRoot(container) {
  debugger; // 🔴 断点1：createRoot — 创建双根结构
  if (!container) throw new Error('createRoot: container 不能为空');

  console.log('🏗️ createRoot: 创建 FiberRoot');
  const root = createFiberRoot(container);

  console.log('  fiberRoot:', root);
  console.log('  RootFiber:', root.current);

  return {
    _internalRoot: root,
    render(element) {
      debugger; // 🔴 断点2：render — VNode 如何进入 Fiber 系统
      console.log('🚀 render: 开始渲染');
      console.log('  传入的 VNode:', element);
      updateContainer(element, root);
    },
  };
}

function updateContainer(element, container) {
  debugger; // 🔴 断点3：updateContainer — element → HostRoot.pendingProps
  const current = container.current;
  current.pendingProps = { children: element };
  console.log('📦 updateContainer: element 已存入 HostRoot.pendingProps.children');
  scheduleUpdateOnFiber(current);
}

function scheduleUpdateOnFiber(fiber) {
  console.log('📅 scheduleUpdateOnFiber');
  let node = fiber;
  while (node.return !== null) node = node.return;
  const root = node.stateNode;
  performSyncWorkOnRoot(root);
}

const MiniReact = { createElement, Fragment, createRoot };
if (typeof window !== 'undefined') window.MiniReact = MiniReact;
export { createElement, Fragment, createRoot };
export default MiniReact;
