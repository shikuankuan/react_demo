/**
 * ============================================================
 * main.jsx — 第 3 章 Demo：Fiber 架构 + 更新 + Effects List
 * ============================================================
 *
 * 核心演示：
 *   - 首次渲染（全部 Placement）
 *   - 定时器触发 re-render（Update + Effects List）
 *   - 子组件增删（Placement + Deletion）
 *   - 控制台打印 Effects List 遍历过程
 */
import MiniReact from './mini-react/index.js';

// ==================== 状态管理（第 5 章会用 setState 替代） ====================
let counter = 0;
let items = ['FiberRoot', 'RootFiber', 'WIP 树', 'Effects List'];

function increment() {
  counter++;
  console.log(`\n🔄 用户点击：counter → ${counter}`);
  reRender();
}
function removeItem(index) {
  items = items.filter((_, i) => i !== index);
  console.log(`\n🔄 用户删除第 ${index + 1} 项`);
  reRender();
}
function addItem() {
  items.push(`新节点 #${items.length + 1}`);
  console.log(`\n🔄 用户新增一项`);
  reRender();
}

// ==================== 子组件 ====================

function Header() {
  console.log('    👤 Header 组件渲染');
  return (
    <div>
      <h1>🌲 第 3 章：Fiber 架构</h1>
      <p style={{ color: '#888' }}>
        核心新增：<strong>更新支持</strong> + <strong>副作用链表</strong> + <strong>删除操作</strong>
      </p>
    </div>
  );
}

function CounterDisplay({ count }) {
  console.log(`    👤 CounterDisplay 渲染 count=${count}`);
  // 根据 count 奇偶改变颜色
  const color = count % 2 === 0 ? '#61dafb' : '#a6e22e';
  return (
    <div style={{ padding: '16px', background: '#16213e', borderRadius: '8px', textAlign: 'center', margin: '12px 0' }}>
      <div style={{ fontSize: '48px', fontWeight: 'bold', color }}>{count}</div>
      <button onClick={increment}>➕ +1（触发 re-render）</button>
      <p style={{ color: '#888', fontSize: '12px', marginTop: '8px' }}>
        🎨 偶数=蓝 / 奇数=绿 — 观察 Update 标记
      </p>
    </div>
  );
}

function ItemList({ items, onRemove }) {
  console.log(`    👤 ItemList 渲染 items=${items.length}`);
  return (
    <div style={{ margin: '12px 0' }}>
      <h3 style={{ display: 'inline', marginRight: '12px' }}>📋 动态列表</h3>
      <button onClick={addItem} style={{ fontSize: '12px' }}>➕ 新增</button>
      <ul style={{ marginTop: '8px' }}>
        {items.map((item, i) => (
          <li key={item} style={{ padding: '6px 0', borderBottom: '1px solid #333' }}>
            {item}
            <button
              onClick={() => onRemove(i)}
              style={{ background: '#e06c75', fontSize: '11px', padding: '2px 8px', marginLeft: '12px' }}
            >
              ✕ 删除
            </button>
          </li>
        ))}
      </ul>
      <p style={{ color: '#666', fontSize: '11px' }}>
        💡 新增→观察 Placement | 删除→观察 Deletion | 改颜色→观察 Update
      </p>
    </div>
  );
}

function Footer() {
  console.log('    👤 Footer 组件渲染');
  return (
    <p style={{ color: '#555', fontSize: '12px', marginTop: '24px', borderTop: '1px solid #333', paddingTop: '12px' }}>
      ✅ 第 3 章完成 — 打开控制台观察 Effects List 遍历
    </p>
  );
}

// ==================== 根组件 ====================

function App() {
  console.log('    👤 App 组件渲染');
  return (
    <div>
      <Header />
      <CounterDisplay count={counter} />
      <ItemList items={items} onRemove={removeItem} />
      <Footer />
    </div>
  );
}

// ==================== 渲染 ====================

function reRender() {
  const rootObj = window.__rootObj;
  rootObj.render(<App />);
}

console.clear();
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('🌲 第 3 章：Fiber 架构');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

const container = document.getElementById('root');
const root = MiniReact.createRoot(container);
window.__rootObj = root;

console.log('\n📌 首次渲染\n');
root.render(<App />);

setTimeout(() => {
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✅ 首次渲染完成');
  console.log('  fiberRoot.current === finishedWork:', root._internalRoot.current === root._internalRoot.finishedWork ? '✅' : '❌');
  console.log('  #root 总 DOM 节点:', document.getElementById('root').querySelectorAll('*').length);
  console.log('\n  👉 点击 "+1" 按钮触发 re-render，观察控制台：');
  console.log('     - Effects List 只包含有变化的节点');
  console.log('     - Placement（新增） / Update（更新） / Deletion（删除）');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}, 100);
