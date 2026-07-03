/**
 * =====================================================
 * 第 1 章 Demo：App 组件 + 入口
 * =====================================================
 *
 * 请打开浏览器控制台（F12）查看 VNode 结构和 JSX 编译结果。
 */

import MiniReact from './mini-react/index.js';

// MiniReact 必须在 JSX 编译前可用（Vite 注入为全局引用）
// vite.config.js 中配置了 jsxFactory: 'MiniReact.createElement'
// 因此 JSX 在编译时直接调用 MiniReact.createElement

// ==================== 子组件 ====================

function UserCard(props) {
  return (
    <div className="user-card" style={{ border: '1px solid #333', padding: '12px', borderRadius: '6px', margin: '8px 0' }}>
      <h3>{props.name}</h3>
      <p style={{ color: '#888' }}>{props.role}</p>
    </div>
  );
}

function Counter() {
  let count = 0; // 注意：这还不是 React state，只是一个展示用的闭包变量
  return (
    <div style={{ margin: '12px 0' }}>
      <span style={{ marginRight: '8px', fontSize: '18px' }}>计数: {count}</span>
      <button onClick={() => alert('这是原生 DOM 事件，第 5 章会实现 setState！')}>
        +1
      </button>
    </div>
  );
}

// ==================== 根组件 ====================

function App() {
  const title = 'Hello Mini React';
  const items = ['JSX 编译', 'VNode 结构', 'createElement', '$$typeof'];

  return (
    <div>
      <h1 style={{ color: '#61dafb' }}>{title}</h1>

      <p className="intro">
        打开 <strong>浏览器控制台 (F12)</strong> 查看 VNode 结构
      </p>

      {/* 条件渲染 */}
      {true && <p style={{ color: '#a6e22e' }}>✅ 条件渲染：表达式为 true 时显示</p>}
      {false && <p>❌ 这一段不会显示</p>}

      {/* 列表渲染（用 key） */}
      <h2>📋 本章学习清单</h2>
      <ul>
        {items.map((item, i) => (
          <li key={i} style={{ padding: '4px 0' }}>
            {i + 1}. {item}
          </li>
        ))}
      </ul>

      {/* 子组件 */}
      <h2>👤 组件示例</h2>
      <UserCard name="Mini React" role="第 1 章 - JSX & Virtual DOM" />

      {/* Fragment & 计数按钮 */}
      <h2>🧪 交互测试</h2>
      <Counter />

      {/* 不同子元素类型的混合 */}
      <h2>📐 各种 JSX 写法</h2>
      <div style={{ fontSize: '14px' }}>
        <p>1. 纯文本子元素</p>
        <p>2. 嵌套 <strong>标签</strong></p>
        <p>3. {'表达式' + ' ' + '插值'}</p>
        <p>4. 数字: {42}</p>
        <p>5. 布尔值不渲染: {true}{false}</p>
      </div>
    </div>
  );
}

// ==================== 渲染 ====================

// ---- 第 1 步：查看 JSX 编译结果 ----
// console 里可以看到 MiniReact.createElement 的调用结果
console.group('🔍 JSX 编译 → createElement → VNode');
const appVNode = <App />;
console.log('App VNode:', appVNode);
console.log('  $$typeof:', appVNode.$$typeof.toString());
console.log('  type:', appVNode.type?.name || appVNode.type);
console.log('  key:', appVNode.key);
console.log('  ref:', appVNode.ref);
console.log('  props:', appVNode.props);
console.groupEnd();

// ---- 第 2 步：手动调用 createElement 对比 JSX ----
console.group('🛠️ 手动 createElement vs JSX');
const byJSX = <div id="app" className="test">Hello</div>;
const byCall = MiniReact.createElement('div', { id: 'app', className: 'test' }, 'Hello');
console.log('JSX 结果:', byJSX);
console.log('手动调用结果:', byCall);
console.log('两者结构相同?', JSON.stringify(byJSX) === JSON.stringify(byCall) ? '✅ 是' : '检查 Object.freeze');
console.groupEnd();

// ---- 第 3 步：复杂嵌套结构的 VNode 树 ----
console.group('🌲 复杂嵌套 VNode 树');
const complexVNode = (
  <div id="root">
    <h1>标题</h1>
    <ul>
      <li key="a">A</li>
      <li key="b">B</li>
      <li key="c">C</li>
    </ul>
  </div>
);
console.log('div > h1 + ul > li×3');
console.dir(complexVNode);
console.groupEnd();

// ---- 第 4 步：Fragment ----
console.group('📦 Fragment');
const withFragment = (
  <>
    <p>片段子元素 1</p>
    <p>片段子元素 2</p>
  </>
);
console.log('Fragment VNode:', withFragment);
console.log('Fragment type:', withFragment.type);
console.log('  (Symbol.for("react.fragment"))');
console.groupEnd();

// ---- 第 5 步：渲染到屏幕 ----
// 渲染流程（简化版）：VNode → 真实 DOM → 挂载
MiniReact.render(appVNode, document.getElementById('root'));
console.log('✅ 渲染完成！DOM 已挂载到 #root');

// ---- 第 6 步：挂载后检查 DOM 结构 ----
setTimeout(() => {
  console.group('🖥️ 最终 DOM 结构');
  const root = document.getElementById('root');
  console.log('root.innerHTML (前300字符):', root.innerHTML.slice(0, 300));
  console.log('root 子节点数:', root.children.length);
  console.groupEnd();
}, 0);
