/**
 * ============================================================
 * main.jsx — 第 2 章 Demo：createRoot + 首次渲染
 * ============================================================
 *
 * 打开控制台 (F12) 可以看到完整的渲染调用链：
 *
 *   createRoot(container)
 *     → createFiberRoot → FiberRoot + RootFiber
 *   root.render(<App />)
 *     → updateContainer → scheduleUpdateOnFiber
 *       → performSyncWorkOnRoot
 *         ├── prepareFreshStack (创建 WIP)
 *         ├── workLoopSync (beginWork/completeWork)
 *         │     ├── 📍 beginWork: HostRoot
 *         │     ├── 📍 beginWork: FunctionComponent App
 *         │     ├── 📍 beginWork: HostComponent div
 *         │     ├── 📍 beginWork: HostComponent h1
 *         │     ├── 📍 beginWork: HostText "Hello..."
 *         │     ├── 📍 completeWork: HostText
 *         │     ├── 📍 completeWork: HostComponent h1
 *         │     ├── ... 依次 complete
 *         │     └── 📍 completeWork: HostRoot
 *         └── commitRoot
 *               └── 🔨 Placement: 逐个插入 DOM
 */

import MiniReact from './mini-react/index.js';

// ==================== 子组件 ====================

function Header({ title }) {
  console.log('    👤 Header 函数组件被调用');
  return <h1>{title}</h1>;
}

function FeatureList({ items }) {
  console.log('    👤 FeatureList 函数组件被调用');
  return (
    <ul>
      {items.map((item, i) => (
        <li key={i} style={{ padding: '4px 0' }}>
          {i + 1}. {item}
        </li>
      ))}
    </ul>
  );
}

function Footer() {
  console.log('    👤 Footer 函数组件被调用');
  return (
    <p style={{ color: '#888', fontSize: '12px', marginTop: '24px', borderTop: '1px solid #333', paddingTop: '12px' }}>
      ✅ 首次渲染成功 — 查看控制台追踪完整调用栈
    </p>
  );
}

// ==================== 根组件 ====================

function App() {
  debugger;
  console.log('    👤 App 函数组件被调用');
  const items = [
    'FiberRoot — 整个应用的根',
    'RootFiber — Fiber 调度树的根',
    'createWorkInProgress — 双缓冲机制',
    'beginWork — 创建子 Fiber + 协调',
    'completeWork — 创建 DOM + 收集副作用',
    'commitRoot — 一次性提交 DOM',
  ];

  return (
    <div>
      <Header title="第 2 章：createRoot 与首次渲染" />

      <div style={{ background: '#16213e', borderRadius: '8px', padding: '16px', margin: '12px 0' }}>
        <h2 style={{ fontSize: '16px', color: '#61dafb' }}>📋 首次渲染流程（本章实现）</h2>

        <div style={{ fontSize: '13px', lineHeight: '2' }}>
          <p>1️⃣ <code>createRoot(container)</code> → FiberRoot + RootFiber</p>
          <p>2️⃣ <code>root.render(&lt;App /&gt;)</code> → updateContainer → scheduleUpdateOnFiber</p>
          <p>3️⃣ <code>prepareFreshStack</code> → current 基础上创建 WIP 树</p>
          <p>4️⃣ <code>workLoopSync</code> → beginWork 向下 → completeWork 向上</p>
          <p>5️⃣ <code>commitRoot</code> → DOM 一次性插入页面</p>
          <p>6️⃣ <code>fiberRoot.current = finishedWork</code> — 双缓冲切换</p>
        </div>
      </div>

      <h2>🧩 组件嵌套测试</h2>
      <FeatureList items={items} />
      <Footer />
    </div>
  );
}

// ==================== 渲染入口 ====================

console.clear();
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('🏗️  第 2 章：createRoot 与首次渲染');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

// ---------- 第 1 步：createRoot ----------
const container = document.getElementById('root');
const root = MiniReact.createRoot(container);

console.log('\n📌 root 对象结构:');
console.log('  root._internalRoot:', root._internalRoot);
console.log('  root._internalRoot.current:', root._internalRoot.current);
console.log('  root._internalRoot.current.tag:', root._internalRoot.current.tag === 3 ? 'HostRoot ✅' : '❌');

// ---------- 第 2 步：render ----------
const appVNode = <App />;
console.log('\n📌 <App /> VNode:');
console.log('  type:', appVNode.type?.name || appVNode.type);
console.log('  $$typeof:', appVNode.$$typeof.toString());

console.log('\n🚀 开始 root.render(<App />)...\n');
root.render(appVNode);

// ---------- 第 3 步：render 完成后检查 ----------
setTimeout(() => {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✅ 渲染完成！验证结果：');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // 检查 DOM
  const rootDOM = document.getElementById('root');
  console.log('  📌 #root 下直接子元素数:', rootDOM.children.length);
  console.log('  📌 #root 总 DOM 节点数:', rootDOM.querySelectorAll('*').length);
  console.log('  📌 root.innerHTML (前 200 字符):', rootDOM.innerHTML.substring(0, 200));

  // 检查双缓冲是否已切换
  console.log('  📌 fiberRoot.current === fiberRoot.finishedWork?',
    root._internalRoot.current === root._internalRoot.finishedWork ? '✅ 是' : '❌ 否'
  );

  // 检查 Fiber 树
  const currentRootFiber = root._internalRoot.current;
  console.log('  📌 HostRoot.child.type:', currentRootFiber.child?.type?.name || '(null)');
  console.log('  📌 HostRoot.child.alternate:', currentRootFiber.child?.alternate ? '✅ 存在' : '❌ 不存在');
}, 0);
