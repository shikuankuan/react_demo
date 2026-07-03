# React 18 简化版源码教程

> 从零手写 React 18 核心机制，覆盖面试高频原理，每章可独立运行自测

## 项目概述

本教程将 React 18 的核心源码拆解为 **12 个章节**，每章实现一个独立可运行的简化版模块。使用 Vite 构建，零配置即可在本地浏览器中测试每一章的效果和原理。

### 学习路线

```
第1章 JSX → 第2章 createRoot → 第3章 Fiber → 第4章 Diff
    ↓           ↓                ↓            ↓
第5章 setState → 第6章 useState → 第7章 useEffect → 第8章 memo系Hooks
    ↓              ↓                ↓                ↓
第9章 Scheduler → 第10章 Lane → 第11章 Commit → 第12章 Concurrent
```

### 环境要求

- Node.js >= 16
- 浏览器（Chrome/Edge/Firefox 最新版）
- 编辑器推荐 VS Code

### 快速开始

```bash
# 在任一章节目录下
cd chapter-01-jsx
npm install
npm run dev
# 浏览器打开 http://localhost:5173
```

---

## 目录结构

```
react_demo/
├── README.md                    # 本文件（课程大纲 + 教案）
├── chapter-01-jsx/              # 第1章：JSX 与 Virtual DOM
├── chapter-02-createRoot/       # 第2章：createRoot 与首次渲染
├── chapter-03-fiber/            # 第3章：Fiber 架构
├── chapter-04-diff/             # 第4章：Reconciliation Diff 算法
├── chapter-05-setState/         # 第5章：批量更新与 setState
├── chapter-06-useState/         # 第6章：useState & useReducer
├── chapter-07-useEffect/        # 第7章：useEffect & useLayoutEffect
├── chapter-08-memo-hooks/       # 第8章：useRef / useMemo / useCallback
├── chapter-09-scheduler/        # 第9章：Scheduler 时间切片
├── chapter-10-lane/             # 第10章：Lane 优先级模型
├── chapter-11-commit/           # 第11章：Commit 阶段与 DOM 操作
└── chapter-12-concurrent/       # 第12章：Concurrent 特性
```

---

## 第1章：JSX 与 createElement → Virtual DOM

### 学习目标

1. 理解 JSX 的本质（语法糖 → `React.createElement` 调用）
2. 手写 `createElement` 函数，构建 Virtual DOM 树
3. 理解 VNode 的数据结构（type、props、key、ref）
4. 了解 Babel JSX 编译结果

### 核心知识点

#### JSX 编译原理

```jsx
// 你写的：
<div id="app" className="container">
  <h1>Hello</h1>
  <span>World</span>
</div>

// Babel 编译后：
React.createElement("div", { id: "app", className: "container" },
  React.createElement("h1", null, "Hello"),
  React.createElement("span", null, "World")
)
```

#### Virtual DOM 节点结构

```js
const vnode = {
  $$typeof: Symbol.for('react.element'), // 防止 XSS
  type: 'div',          // 元素类型（宿主组件是字符串，函数组件是 function）
  key: null,            // diff 优化
  ref: null,            // 真实 DOM 引用
  props: {
    id: 'app',
    className: 'container',
    children: [/* 子 VNode */]
  }
}
```

#### 关键实现：createElement

```js
function createElement(type, config, ...children) {
  const props = {};

  // 1. 提取 key 和 ref（React 内部使用，不传给 DOM）
  let key = null;
  let ref = null;
  if (config != null) {
    if (config.key !== undefined) key = '' + config.key;
    if (config.ref !== undefined) ref = config.ref;
    // 2. 其余属性放入 props
    for (const propName in config) {
      if (config.hasOwnProperty(propName) && propName !== 'key' && propName !== 'ref') {
        props[propName] = config[propName];
      }
    }
  }

  // 3. 处理 children
  if (children.length === 1) {
    props.children = children[0];
  } else if (children.length > 1) {
    props.children = children;
  }

  return {
    $$typeof: Symbol.for('react.element'),
    type,
    key,
    ref,
    props,
  };
}
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| JSX 的本质是什么？ | `React.createElement()` 的语法糖，返回 VNode 对象 |
| `$$typeof` 的作用？ | 防止 XSS 注入，服务端渲染的 JSON 数据中不能包含 Symbol |
| `key` 的作用？ | 帮助 diff 算法识别元素增删移动，避免原地复用导致状态错乱 |
| 为什么用户自定义组件必须大写？ | Babel 编译时小写当字符串（原生标签），大写当变量（组件引用） |

### 自测方式

1. 在浏览器控制台打印 `createElement` 的返回值，验证 VNode 结构
2. 嵌套 JSX → 检查 children 的嵌套层级
3. 传入 key、ref → 检查它们不在 props 中

---

## 第2章：createRoot 与首次渲染

### 学习目标

1. 理解 React 18 `createRoot` API 的设计意图
2. 手写 `createRoot` 和 `render` 的简化实现
3. 完成首次从 VNode 到真实 DOM 的渲染
4. 理解 root Fiber 节点的创建

### 核心知识点

#### React 17 vs React 18 入口对比

```js
// React 17
ReactDOM.render(<App />, document.getElementById('root'));

// React 18
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
```

> React 18 改为 createRoot 的原因：为 Concurrent Mode 做准备，FiberRoot 和 RootFiber 需要在 render 之前创建好。

#### 双根节点结构

```
FiberRootNode (整个应用的根，包含 container 信息)
    └── current → RootFiber (Fiber 树的根节点)
                        └── child → App 的 Fiber
```

#### 关键实现：createRoot + render

```js
function createRoot(container) {
  const root = createFiberRoot(container);
  return {
    render(element) {
      // element 是 <App /> 编译后的 VNode
      updateContainer(element, root);
    }
  };
}

function createFiberRoot(containerInfo) {
  // FiberRootNode → 整个应用的根
  const fiberRoot = {
    containerInfo,
    current: null,
    finishedWork: null,
  };

  // RootFiber → Fiber 树的根节点
  const rootFiber = createFiber(HostRoot);
  fiberRoot.current = rootFiber;
  rootFiber.stateNode = fiberRoot;

  return fiberRoot;
}

function createFiber(tag, pendingProps, key) {
  return {
    tag,               // 节点类型标记
    key: key || null,
    type: null,
    stateNode: null,   // 对应的真实 DOM / 组件实例
    return: null,      // 父 Fiber
    child: null,       // 第一个子 Fiber
    sibling: null,     // 下一个兄弟 Fiber
    pendingProps: pendingProps || {},
    memoizedProps: null,
    memoizedState: null,
    updateQueue: null,
    flags: NoFlags,    // 副作用标记
    subtreeFlags: NoFlags,
    deletions: null,
    alternate: null,   // current ↔ workInProgress 双缓冲
  };
}
```

#### 首次渲染流程

```
createRoot(container)
  → createFiberRoot(container)  创建 FiberRoot + RootFiber
  → root.render(<App />)
    → updateContainer(vnode, fiberRoot)
      → scheduleUpdateOnFiber(rootFiber)
        → performSyncWorkOnRoot(root)
          → beginWork → completeWork → commitRoot
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| createRoot vs ReactDOM.render？ | createRoot 为 concurrent 模式做准备，内部创建 FiberRoot；老 API 同步渲染 |
| FiberRoot 和 RootFiber 的关系？ | FiberRoot 是整个容器根（含 container 引用），RootFiber 是调度树的根节点 |
| 首次渲染调用栈是怎样的？ | createRoot→createFiberRoot→render→updateContainer→scheduleUpdateOnFiber→performSyncWork→beginWork→completeWork→commitRoot |

### 自测方式

1. 浏览器中渲染一个简单的 `<div>Hello</div>`
2. 在控制台打印 `root._internalRoot` 查看 FiberRoot 和 RootFiber 结构
3. 确认 DOM 正确挂载到 container

---

## 第3章：Fiber 架构

### 学习目标

1. 深入理解 Fiber 节点的数据结构
2. 理解 Fiber 树的链表遍历机制（child → sibling → return）
3. 理解双缓冲（current ↔ workInProgress）机制
4. 手写 beginWork 和 completeWork 的简化版

### 核心知识点

#### 为什么需要 Fiber？

| 问题 | Stack Reconciler（React 15） | Fiber Reconciler（React 16+） |
|------|------|------|
| 调度方式 | 递归，不可中断 | 链表遍历，可中断/恢复 |
| 优先级 | 无 | 支持优先级调度 |
| 渲染模式 | 同步 | 支持异步（concurrent） |
| DOM 更新 | 一次性提交 | 分片渲染 + 一次性提交 |

#### Fiber 节点核心字段

```js
// 完整的 Fiber 数据结构（简化）
const fiber = {
  // === 结构信息（链表指针）===
  tag: FunctionComponent,  // 节点类型：HostComponent / FunctionComponent 等
  key: null,
  type: 'div' | App,       // 对应元素类型
  stateNode: domNode,      // 对应真实 DOM 或类组件实例

  return: parentFiber,     // 父节点 → 处理完当前分支后返回
  child: firstChildFiber,  // 第一个子节点
  sibling: nextSiblingFiber, // 下一个兄弟节点

  // === 工作状态 ===
  pendingProps: {},        // 新的 props
  memoizedProps: {},       // 已经生效的 props
  memoizedState: hookState, // 函数组件的 hooks 链表
  updateQueue: {},         // 更新队列（setState 调用）

  // === 副作用 ===
  flags: Placement | Update | Deletion,  // 当前 Fiber 的副作用
  subtreeFlags: Placement,              // 子树副作用（合并所有子节点）

  // === 双缓冲 ===
  alternate: workInProgressFiber,  // current ↔ WIP 互相指向
};
```

#### 遍历模式（深度优先）

```
        A
       /
      B → C → D
             /
            E → F

遍历顺序：A → B → C → E → F → D
指针操作：
  beginWork(A):  A.child = B, 进入 B
  beginWork(B):  B.child = null, B.sibling = C, completeWork(B), 进入 C
  beginWork(C):  C.child = E, 进入 E
  beginWork(E):  E.child = null, E.sibling = F, completeWork(E), 进入 F
  beginWork(F):  F.child = null, F.sibling = null, completeWork(F), C.sibling = D, completeWork(C), 进入 D
  beginWork(D):  D.child = null, D.sibling = null, completeWork(D), completeWork(A)
```

#### 双缓冲机制

```js
// current 是屏幕上已经渲染的树，workInProgress 是正在构建的树
// 二者通过 alternate 互相引用

function createWorkInProgress(current, pendingProps) {
  let workInProgress = current.alternate;
  if (workInProgress === null) {
    // 首次渲染：创建 alternate
    workInProgress = createFiber(current.tag, pendingProps, current.key);
    workInProgress.stateNode = current.stateNode;
    current.alternate = workInProgress;
    workInProgress.alternate = current;
  } else {
    // 更新：复用已有的 alternate
    workInProgress.pendingProps = pendingProps;
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;
  }
  return workInProgress;
}

// commit 阶段完成后，交换 current 和 WIP
// fiberRoot.current = finishedWork;  // WIP 变成新的 current
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| Fiber 解决了什么问题？ | 同步递归不可中断→链表可中断遍历，支持优先级调度和 concurrent mode |
| 双缓冲是什么？ | current 树（屏幕显示）和 workInProgress 树（后台构建），完成 commit 后交换 |
| Fiber 树怎么遍历？ | 深度优先：先 child、没有 child 走 sibling、没有 sibling 走 return |
| beginWork/completeWork 做什么？ | beginWork 创建子 Fiber + diff；completeWork 创建/更新 DOM，收集副作用 |

### 自测方式

1. 打印 Fiber 树结构，验证 child/sibling/return 指针
2. 跟踪一次渲染的 beginWork/completeWork 调用顺序
3. 检查 alternate 的双向引用是否正确
4. 确认 commit 后 current 被正确替换

---

## 第4章：Reconciliation Diff 算法

### 学习目标

1. 理解 React diff 算法的三大策略
2. 手写单节点 diff（reconcileSingleElement）
3. 手写多节点 diff（reconcileChildrenArray / 两轮遍历）
4. 理解 key 在 diff 中的核心作用

### 核心知识点

#### 三大策略

| 策略 | 规则 | 原因 |
|------|------|------|
| **Tree Diff** | 只对同级元素进行 diff | 跨层级移动极少发生，逐层比较 O(n³)→O(n) |
| **Component Diff** | 同类型组件继续 diff，不同类型直接卸载重建 | 类型变了子树的 DOM 大概率全变 |
| **Element Diff** | 通过 key 标识元素，进行插入/移动/删除 | 避免列表重排时逐个对比的低效 |

#### 单节点 diff（reconcileSingleElement）

```js
function reconcileSingleElement(returnFiber, currentFirstChild, newChild) {
  const key = newChild.key;
  let child = currentFirstChild;

  while (child !== null) {
    // 1. key 相同 → 复用
    if (child.key === key) {
      if (child.type === newChild.type) {
        // 类型也相同 → 复用 Fiber，更新 props
        deleteRemainingChildren(returnFiber, child.sibling);
        const existing = useFiber(child, newChild.props);
        existing.return = returnFiber;
        return existing;
      } else {
        // key 同但 type 不同 → 删除当前及所有兄弟
        deleteRemainingChildren(returnFiber, child);
        break;
      }
    } else {
      // key 不同 → 删除当前这个
      deleteChild(returnFiber, child);
    }
    child = child.sibling;
  }

  // 2. 没有可复用的 → 新建 Fiber
  const created = createFiberFromElement(newChild);
  created.return = returnFiber;
  return created;
}
```

#### 多节点 diff（数组 reconcileChildrenArray）—— 两轮遍历

**第一轮：处理更新（位置不变的节点）**

```js
function reconcileChildrenArray(returnFiber, currentFirstChild, newChildren) {
  let resultingFirstChild = null;
  let previousNewFiber = null;
  let oldFiber = currentFirstChild;
  let lastPlacedIndex = 0;
  let newIdx = 0;

  // 第一轮：按顺序比较新旧节点，处理更新
  for (; oldFiber !== null && newIdx < newChildren.length; newIdx++) {
    if (oldFiber.index > newIdx) {
      // oldFiber 位置靠后，可能是之前插入的
    }
    const newChild = newChildren[newIdx];
    if (oldFiber.key === newChild.key) {
      // key 相同 → 复用
      const newFiber = useFiber(oldFiber, newChild.props);
      // ... 连接到 resultingFirstChild 链表
      lastPlacedIndex = placeChild(newFiber, lastPlacedIndex, newIdx);
      oldFiber = oldFiber.sibling;
    } else {
      // key 不同 → 第一轮结束
      break;
    }
  }
  // ...
}
```

**第二轮：处理剩余节点（新增 + 移动 + 删除）**

```js
  // 情况1：新 children 还有剩余 → 全新增
  if (oldFiber === null && newIdx < newChildren.length) {
    for (let i = newIdx; i < newChildren.length; i++) {
      const newFiber = createFiberFromElement(newChildren[i]);
      placeChild(newFiber, lastPlacedIndex, i);
      // 连接链表...
    }
  }

  // 情况2：老 Fiber 还有剩余 → 全删除
  if (newIdx === newChildren.length) {
    deleteRemainingChildren(returnFiber, oldFiber);
    return resultingFirstChild;
  }

  // 情况3：都有剩余 → 构建 Map 做移动/删除/新增
  // 把剩余 oldFiber 放入 Map（key → fiber）
  const existingChildren = mapRemainingChildren(oldFiber);
  for (let i = newIdx; i < newChildren.length; i++) {
    const newChild = newChildren[i];
    const matchedFiber = existingChildren.get(newChild.key);
    if (matchedFiber) {
      // 找到了 → 复用或删除（type 不同时）
      existingChildren.delete(newChild.key);
      const newFiber = useFiber(matchedFiber, newChild.props);
      placeChild(newFiber, lastPlacedIndex, i);
      // 连接链表...
    } else {
      // 没找到 → 新建
      const newFiber = createFiberFromElement(newChild);
      placeChild(newFiber, lastPlacedIndex, i);
      // 连接链表...
    }
  }
  // Map 中剩余的 → 删除
  existingChildren.forEach(child => deleteChild(returnFiber, child));
```

#### placeChild：判断是原地更新还是需要移动

```js
function placeChild(newFiber, lastPlacedIndex, newIndex) {
  newFiber.index = newIndex;
  const current = newFiber.alternate;
  if (current !== null) {
    const oldIndex = current.index;
    if (oldIndex < lastPlacedIndex) {
      // 需要移动：老位置在新"锚点"前面
      newFiber.flags |= Placement;
      return lastPlacedIndex;
    } else {
      // 不需要移动
      return oldIndex;
    }
  } else {
    // 新创建的节点 → 标记插入
    newFiber.flags |= Placement;
    return lastPlacedIndex;
  }
}
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| React diff 的三大策略是什么？ | Tree Diff（同级比较）、Component Diff（类型不同直接替换）、Element Diff（key 标识） |
| 为什么不能用 index 做 key？ | 列表重排时 index 不变但内容变了，React 误判为同一节点，可能导致状态错乱 |
| diff 时间复杂度？ | O(n)，通过三个策略将 O(n³) 优化到 O(n) |
| 两轮遍历的目的？ | 第一轮找位置不变的更新，第二轮用 Map 处理移动/新增/删除 |

### 自测方式

1. 列表数据 `[A,B,C]` → `[A,C,B]`，验证 B 被标记为 Placement 移动
2. 列表 `[A,B,C]` → `[A,C]`，验证 B 被标记为 Deletion
3. 列表 `[A,B]` → `[A,B,C]`，验证 C 被标记为 Placement 新增
4. 用 index 做 key 的列表重新排序，对比用 id 做 key 的区别

---

## 第5章：批量更新与 setState 机制

### 学习目标

1. 理解 React 18 自动批处理机制
2. 手写 `setState` 的更新队列（UpdateQueue）
3. 理解函数式更新和对象式更新的区别
4. 掌握 `flushSync` 的原理

### 核心知识点

#### 更新队列结构

```js
// Update 链表节点
function createUpdate(action) {
  return {
    action,      // setState 的值或函数
    next: null,  // 指向下一个 Update
    lane: NoLane, // 优先级
  };
}

// UpdateQueue（环形链表）
const queue = {
  pending: null, // 指向最后一个 Update
  // 遍历：first = pending.next, 当 next === first 时遍历结束
};

function enqueueUpdate(fiber, update) {
  const updateQueue = fiber.updateQueue;
  if (updateQueue === null) return;

  const pending = updateQueue.pending;
  if (pending === null) {
    // 第一个 update，自己指向自己
    update.next = update;
  } else {
    // 插入到环形链表
    update.next = pending.next;
    pending.next = update;
  }
  updateQueue.pending = update;
}
```

#### React 18 自动批处理

```js
// React 17：只有事件处理函数中的 setState 会批处理
setTimeout(() => {
  setCount(c => c + 1); // 触发一次 render
  setCount(c => c + 1); // 又触发一次 render
}, 1000);

// React 18：所有 setState 都批处理
setTimeout(() => {
  setCount(c => c + 1); // 
  setCount(c => c + 1); // 合并为一次 render
}, 1000);

// 退出批处理：flushSync
flushSync(() => {
  setCount(c => c + 1); // 立即同步渲染
});
```

#### 批处理实现原理

```js
let isBatchingUpdates = false;
let batchUpdateQueue = [];

function batchedUpdates(fn) {
  const prevIsBatching = isBatchingUpdates;
  isBatchingUpdates = true;

  fn(); // 执行期间所有 setState 只是入队

  isBatchingUpdates = prevIsBatching;
  // 批量执行所有收集到的更新
  flushBatchUpdates();
}

function scheduleUpdateOnFiber(fiber) {
  if (isBatchingUpdates) {
    // 批处理模式：先入队
    batchUpdateQueue.push(fiber);
  } else {
    // 非批处理：立即调度
    performSyncWorkOnRoot(fiber);
  }
}
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| React 18 批处理改进了什么？ | 老版本只在合成事件中批处理，setTimeout/Promise 中不批处理；18 全部批处理 |
| flushSync 的作用？ | 强制同步渲染，退出批处理上下文 |
| UpdateQueue 为什么用环形链表？ | 插入 O(1)，只需改指针；方便在中断恢复时继续遍历 |
| setState 是同步还是异步？ | 在 React 合成事件和生命周期中是"异步"（批处理），在 addEventListener/setTimeout 中看版本 |

### 自测方式

1. 连续调用 3 次 setState，验证只渲染 1 次
2. 在 setTimeout 中调用 setState 验证 18 的自动批处理
3. 使用函数式更新 `setCount(c => c + 1)` 连续 3 次，验证结果累计
4. 用 flushSync 包裹验证立即渲染

---

## 第6章：Hooks 原理 — useState & useReducer

### 学习目标

1. 理解 Hooks 存储机制（Fiber 上的 memoizedState 链表）
2. 手写 useState 的简化实现
3. 手写 useReducer 的简化实现
4. 理解 Hook 的调用顺序为什么必须稳定

### 核心知识点

#### Hook 数据结构

```js
// 每个 Hook 是一个节点，通过 next 串成链表
const hook = {
  memoizedState: null,    // 当前状态值
  baseState: null,        // 基础状态
  baseQueue: null,        // 待处理的更新队列
  queue: {                // update 队列（环形链表）
    pending: null,
    dispatch: null,
  },
  next: null,             // 下一个 Hook
};

// Fiber 上存储的是 Hook 链表的头节点
fiber.memoizedState = firstHook;
```

#### useState 完整实现

```js
// ===== Mount 阶段 =====
function mountState(initialState) {
  const hook = mountWorkInProgressHook();
  if (typeof initialState === 'function') {
    initialState = initialState();
  }
  hook.memoizedState = hook.baseState = initialState;

  const queue = {
    pending: null,
    dispatch: null,
  };
  hook.queue = queue;

  // 创建 dispatch 函数（闭包绑定当前 fiber 和 queue）
  const dispatch = (queue.dispatch = dispatchSetState.bind(
    null,
    currentlyRenderingFiber,
    queue
  ));

  return [hook.memoizedState, dispatch];
}

// ===== Update 阶段 =====
function updateState(initialState) {
  const hook = updateWorkInProgressHook();
  const queue = hook.queue;

  // 1. 遍历更新队列，计算新状态
  let newState = hook.memoizedState;
  const pending = queue.pending;

  if (pending !== null) {
    let first = pending.next;
    let update = first;
    do {
      const action = update.action;
      if (typeof action === 'function') {
        newState = action(newState);  // 函数式更新
      } else {
        newState = action;             // 值更新
      }
      update = update.next;
    } while (update !== first);

    queue.pending = null; // 清空队列
  }

  hook.memoizedState = newState;
  return [hook.memoizedState, queue.dispatch];
}
```

#### dispatchSetState 实现

```js
function dispatchSetState(fiber, queue, action) {
  const update = createUpdate(action);

  // 插入环形更新队列
  const pending = queue.pending;
  if (pending === null) {
    update.next = update;
  } else {
    update.next = pending.next;
    pending.next = update;
  }
  queue.pending = update;

  // 调度更新
  scheduleUpdateOnFiber(fiber);
}
```

#### useReducer 实现

```js
function mountReducer(reducer, initialArg, init) {
  const hook = mountWorkInProgressHook();
  hook.memoizedState = init !== undefined ? init(initialArg) : initialArg;

  const queue = {
    pending: null,
    dispatch: null,
  };
  hook.queue = queue;

  const dispatch = (queue.dispatch = dispatchReducerAction.bind(
    null,
    currentlyRenderingFiber,
    queue,
    reducer  // ← 多了 reducer
  ));

  return [hook.memoizedState, dispatch];
}

// useState 本质上是 useReducer 的特例
function useState(initialState) {
  return useReducer(basicStateReducer, initialState);
}
function basicStateReducer(state, action) {
  return typeof action === 'function' ? action(state) : action;
}
```

#### Hook 链表的工作流程

```js
let currentlyRenderingFiber = null;
let workInProgressHook = null; // 当前正在处理的 Hook
let currentHook = null;        // current 树中对应的 Hook

// Mount 阶段：创建新的 Hook 节点
function mountWorkInProgressHook() {
  const hook = { memoizedState: null, baseState: null, queue: null, next: null };

  if (workInProgressHook === null) {
    // 第一个 Hook → 挂到 Fiber 上
    currentlyRenderingFiber.memoizedState = workInProgressHook = hook;
  } else {
    // 后续 Hook → 挂到链表尾
    workInProgressHook = workInProgressHook.next = hook;
  }
  return workInProgressHook;
}

// Update 阶段：复用老 Hook 并推进
function updateWorkInProgressHook() {
  // currentHook 初始指向 current Fiber 上第一个 Hook
  let nextCurrentHook = null;
  if (currentHook === null) {
    const current = currentlyRenderingFiber.alternate;
    nextCurrentHook = current ? current.memoizedState : null;
  } else {
    nextCurrentHook = currentHook.next;
  }

  currentHook = nextCurrentHook;

  // 基于 currentHook 创建或复用 WIP Hook
  const newHook = {
    memoizedState: currentHook.memoizedState,
    baseState: currentHook.baseState,
    queue: currentHook.queue,
    next: null,
  };

  if (workInProgressHook === null) {
    currentlyRenderingFiber.memoizedState = workInProgressHook = newHook;
  } else {
    workInProgressHook = workInProgressHook.next = newHook;
  }

  return workInProgressHook;
}
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| Hooks 为什么不能放在条件语句中？ | Hook 按调用顺序通过链表存储，条件变化导致链表错位，状态对应错误 |
| useState vs useReducer？ | useState 是 useReducer 的特例（reducer = basicStateReducer） |
| Hook 状态存在哪里？ | Fiber 节点的 memoizedState 字段，每个 Hook 节点通过 next 形成链表 |
| 为什么每次渲染 Hook 的调用顺序必须一致？ | mount 和 update 阶段依赖链表顺序一一对应来找到正确的 Hook 节点 |

### 自测方式

1. 组件中用 3 个 useState，验证第二次渲染时状态保留
2. 写一个计数器组件，连续调用 3 次 dispatch，验证结果
3. 故意在条件语句中调用 Hook，观察状态错乱
4. 用 useReducer 实现一个 todo list 的增删改

---

## 第7章：Hooks 原理 — useEffect & useLayoutEffect

### 学习目标

1. 理解 Effect 的数据结构和创建机制
2. 掌握 useEffect 的调度时机（异步 vs 同步）
3. 掌握 useLayoutEffect 的调度时机（commit 阶段的 layout 子阶段）
4. 理解 deps 比较算法和 cleanup 机制

### 核心知识点

#### Effect 数据结构

```js
const effect = {
  tag: HookHasEffect | HookPassive,  // 标记：是否需要执行
  create: () => { /* 副作用函数 */ },
  destroy: () => { /* 清理函数 */ },
  deps: [dep1, dep2],   // 依赖数组
  next: null,            // 下一个 Effect（链表）
};

// Hook 的 memoizedState 指向 Effect 链表
hook.memoizedState = effect;
```

#### useEffect 完整实现

```js
function mountEffect(create, deps) {
  return mountEffectImpl(PassiveEffect, HookPassive, create, deps);
}

function updateEffect(create, deps) {
  return updateEffectImpl(PassiveEffect, HookPassive, create, deps);
}

function mountEffectImpl(fiberFlags, hookFlags, create, deps) {
  const hook = mountWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;

  // 给当前 Fiber 打上副作用标记
  currentlyRenderingFiber.flags |= fiberFlags;

  // Effect 存入 hook.memoizedState
  hook.memoizedState = pushEffect(
    HookHasEffect | hookFlags,
    create,
    undefined,
    nextDeps
  );
}

function updateEffectImpl(fiberFlags, hookFlags, create, deps) {
  const hook = updateWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;
  let destroy = undefined;

  if (currentHook !== null) {
    const prevEffect = currentHook.memoizedState;
    destroy = prevEffect.destroy;

    if (nextDeps !== null) {
      const prevDeps = prevEffect.deps;
      // 比较依赖
      if (areHookInputsEqual(nextDeps, prevDeps)) {
        // deps 没变 → 不需要重新执行
        pushEffect(hookFlags, create, destroy, nextDeps);
        return;
      }
    }
  }

  // deps 变了 或 没有 deps → 标记需要执行
  currentlyRenderingFiber.flags |= fiberFlags;
  hook.memoizedState = pushEffect(
    HookHasEffect | hookFlags,
    create,
    destroy,
    nextDeps
  );
}
```

#### Effect 调度时机

```js
// useEffect 的执行时机
function commitRoot(root) {
  // 1. beforeMutation 阶段
  // ...

  // 2. mutation 阶段 → 先执行 useLayoutEffect 的 cleanup
  commitMutationEffects(root);

  // 3. layout 阶段 → 执行 useLayoutEffect 的 create
  commitLayoutEffects(root);

  // 4. 浏览器绘制完成后 → 异步执行 useEffect
  // 使用 scheduler 或微任务调度
  scheduleCallback(NormalPriority, () => {
    flushPassiveEffects(root);
  });
}

// useLayoutEffect：layout 子阶段同步执行
// useEffect：浏览器绘制后异步执行
```

#### useEffect vs useLayoutEffect 执行时序

```
组件渲染
  → beginWork（执行函数组件，收集 Hooks，但不执行 effect）
  → completeWork（生成 DOM）
  → commitMutationEffects（DOM 变更：插入/更新/删除）
  → commitLayoutEffects（useLayoutEffect create 同步执行）   ← 这里
  → 浏览器绘制
  → flushPassiveEffects（useEffect create 异步执行）          ← 这里

下次更新：
  → commitMutationEffects（DOM 变更）
  → commitLayoutEffects（先执行上次 useLayoutEffect cleanup，再执行新的 create）
  → 浏览器绘制
  → flushPassiveEffects（先执行上次 useEffect cleanup，再执行新的 create）
```

#### deps 比较算法

```js
function areHookInputsEqual(nextDeps, prevDeps) {
  if (prevDeps === null) return false;

  for (let i = 0; i < prevDeps.length && i < nextDeps.length; i++) {
    // 使用 Object.is 进行浅比较
    if (Object.is(nextDeps[i], prevDeps[i])) {
      continue;
    }
    return false;
  }
  return true;
}
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| useEffect vs useLayoutEffect？ | useEffect 异步执行（绘制后），useLayoutEffect 同步执行（DOM 变更后、绘制前） |
| deps 比较用的是什么？ | Object.is 浅比较 |
| useEffect 的 cleanup 什么时候执行？ | 下一次 effect 执行前，或组件卸载时 |
| 为什么 deps 不能省略数组但不传？ | 省略 = 每次渲染都执行；空数组 = 仅 mount 执行；不传 = 每次渲染都执行（不同含义） |

### 自测方式

1. 对比 useEffect 和 useLayoutEffect 执行顺序（加 console.log）
2. 在 useLayoutEffect 中修改 DOM → 验证闪烁消失
3. 验证 deps 变化才重新执行
4. 验证组件卸载时 cleanup 执行

---

## 第8章：Hooks 原理 — useRef / useMemo / useCallback

### 学习目标

1. 手写 useRef、useMemo、useCallback 的简化实现
2. 理解 useRef 为什么能保持引用不变
3. 理解 useMemo/useCallback 的缓存机制

### 核心知识点

#### useRef 实现

```js
function mountRef(initialValue) {
  const hook = mountWorkInProgressHook();
  const ref = { current: initialValue };
  hook.memoizedState = ref;
  return ref;
}

function updateRef(initialValue) {
  const hook = updateWorkInProgressHook();
  // 直接返回上一次创建的 ref 对象
  return hook.memoizedState;
}

// useRef 的本质：创建一个 { current: ... } 对象，
// 这个对象在组件的整个生命周期中保持不变
```

#### useMemo 实现

```js
function mountMemo(nextCreate, deps) {
  const hook = mountWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;
  const nextValue = nextCreate();  // 首次一定执行
  hook.memoizedState = [nextValue, nextDeps];
  return nextValue;
}

function updateMemo(nextCreate, deps) {
  const hook = updateWorkInProgressHook();
  const prevState = hook.memoizedState;

  if (prevState !== null && deps !== undefined) {
    const prevDeps = prevState[1];
    if (areHookInputsEqual(deps, prevDeps)) {
      // deps 没变 → 返回缓存值
      return prevState[0];
    }
  }

  // deps 变了或不传 deps → 重新计算
  const nextValue = nextCreate();
  hook.memoizedState = [nextValue, deps];
  return nextValue;
}
```

#### useCallback 实现

```js
function mountCallback(callback, deps) {
  const hook = mountWorkInProgressHook();
  hook.memoizedState = [callback, deps];
  return callback;
}

function updateCallback(callback, deps) {
  const hook = updateWorkInProgressHook();
  const prevState = hook.memoizedState;

  if (prevState !== null && deps !== undefined) {
    const prevDeps = prevState[1];
    if (areHookInputsEqual(deps, prevDeps)) {
      // deps 没变 → 返回缓存的同一个函数
      return prevState[0];
    }
  }

  // deps 变了 → 返回新函数
  hook.memoizedState = [callback, deps];
  return callback;
}

// useCallback 本质上是 useMemo 的特例
// useCallback(fn, deps) ≈ useMemo(() => fn, deps)
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| useRef vs useState？ | useRef 改 current 不触发渲染，useState 触发渲染 |
| useRef 的值存在哪里？ | Hook.memoizedState 中，是同一个 `{ current }` 对象 |
| useMemo 和 useCallback 的区别？ | useMemo 缓存计算结果，useCallback 缓存函数引用 |
| useCallback 有什么坑？ | 闭包陷阱：缓存的函数引用的是旧渲染的 state；用函数式更新或把 state 放 deps 中 |

### 自测方式

1. 用 useRef 保存 DOM 引用，验证 `ref.current` 的正确性
2. setInterval 中使用 useRef 保存最新 state 避免闭包问题
3. 对比使用/不使用 useMemo 时子组件的渲染次数
4. 验证 useCallback 在 deps 不变时返回同一个函数引用

---

## 第9章：Scheduler 调度器与时间切片

### 学习目标

1. 理解 Scheduler 的架构和设计目标
2. 手写时间切片（Time Slicing）的实现
3. 理解任务优先级队列（timerQueue + taskQueue）
4. 理解 `shouldYield` 的判断逻辑

### 核心知识点

#### Scheduler 架构

```
scheduleCallback(priority, callback)
    ↓
根据优先级计算过期时间 expirationTime
    ↓
创建 Task 节点 { id, callback, expirationTime, sortIndex }
    ↓
timerQueue（未到期） 或 taskQueue（已到期，准备执行）
    ↓
requestHostCallback → MessageChannel 触发工作循环
    ↓
workLoop:
  while (taskQueue 不为空 && !shouldYield()) {
    执行 task.callback()
  }
```

#### 优先级与过期时间

```js
// 优先级常量
const ImmediatePriority = 1;   // 立即执行，过期时间 -1
const UserBlockingPriority = 2; // 用户交互（250ms 超时）
const NormalPriority = 3;       // 普通更新（5000ms 超时）
const LowPriority = 4;           // 低优先级（10000ms 超时）
const IdlePriority = 5;          // 空闲执行（1073741823ms 超时）

// 过期时间计算
function getTimeoutByPriorityLevel(priorityLevel) {
  switch (priorityLevel) {
    case ImmediatePriority: return IMMEDIATE_PRIORITY_TIMEOUT;  // -1
    case UserBlockingPriority: return USER_BLOCKING_PRIORITY_TIMEOUT; // 250
    case NormalPriority: return NORMAL_PRIORITY_TIMEOUT;        // 5000
    case LowPriority: return LOW_PRIORITY_TIMEOUT;              // 10000
    case IdlePriority: return IDLE_PRIORITY_TIMEOUT;            // 1073741823
  }
}

const expirationTime = startTime + timeout;
```

#### 时间切片（Time Slicing）

```js
let frameInterval = 5; // 默认每帧 5ms 给 React

function shouldYieldToHost() {
  const timeElapsed = getCurrentTime() - startTime;
  if (timeElapsed < frameInterval) {
    return false; // 还没用完时间片，继续工作
  }
  return true; // 时间片用完，让出主线程
}
```

#### 调度循环的触发方式

```js
// 通过 MessageChannel 实现宏任务级别的调度
const channel = new MessageChannel();
const port = channel.port2;

channel.port1.onmessage = performWorkUntilDeadline;

function requestHostCallback(callback) {
  scheduledHostCallback = callback;
  if (!isMessageLoopRunning) {
    isMessageLoopRunning = true;
    port.postMessage(null);  // 触发宏任务
  }
}

function performWorkUntilDeadline() {
  if (scheduledHostCallback !== null) {
    const currentTime = getCurrentTime();
    startTime = currentTime;
    const hasMoreWork = scheduledHostCallback(currentTime);
    if (hasMoreWork) {
      port.postMessage(null); // 还有任务，继续调度
    } else {
      isMessageLoopRunning = false;
    }
  }
}
```

#### 为什么用 MessageChannel 而不是 setTimeout？

| 方式 | 延迟 | 嵌套限制 |
|------|------|---------|
| `setTimeout(fn, 0)` | 最小 4ms（嵌套 >5 层） | 有 |
| `MessageChannel` | ~1ms | 无 |
| `requestAnimationFrame` | 16ms | 受帧率限制 |
| `Promise.resolve()` | 微任务，阻塞渲染 | 不适合 |

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| Scheduler 的作用是什么？ | 把渲染任务拆分成小片，每一片执行 5ms 后让出主线程，避免长时间阻塞 |
| shouldYield 怎么判断？ | 当前时间片剩余 < 5ms 时让出主线程 |
| 为什么用 MessageChannel？ | 宏任务中最快的，没有 setTimeout 的 4ms 延迟和嵌套限制 |
| 两个队列的区别？ | timerQueue 存放未到期任务（按开始时间排序），taskQueue 存放已到期任务（按过期时间排序） |

### 自测方式

1. 写一个包含 50000 个节点的列表渲染，对比有无时间切片的卡顿情况
2. 打印每个 workLoop 的执行时间和是否 yield
3. 验证不同优先级任务的执行顺序
4. 对比 MessageChannel vs setTimeout 的触发延迟

---

## 第10章：Lane 优先级模型

### 学习目标

1. 理解 Lane 模型的二进制位掩码设计
2. 掌握 Lane 的核心位运算
3. 理解 Lane 如何替代 expirationTime 做优先级调度
4. 理解批量更新中 Lane 的合并和分配

### 核心知识点

#### Lane 的定义（位运算）

```js
// Lane 用 31 位二进制表示（共 31 种优先级）
const TotalLanes = 31;
const NoLanes = 0b0000000000000000000000000000000;
const NoLane =  0b0000000000000000000000000000000;

const SyncLane =                   0b0000000000000000000000000000001; // 1
const InputContinuousHydrationLane=0b0000000000000000000000000000010; // 2
const InputContinuousLane =        0b0000000000000000000000000000100; // 4
const DefaultHydrationLane =       0b0000000000000000000000000001000; // 8
const DefaultLane =                0b0000000000000000000000000010000; // 16
// ... 更多 Lane

// 批量更新用
const SyncDefaultLanes = SyncLane | DefaultLane | InputContinuousLane;
```

#### 位运算核心 API

```js
// 1. 获取最高优先级的 Lane
function getHighestPriorityLane(lanes) {
  return lanes & -lanes;  // 取最低位的 1（位运算技巧）
  // 例：lanes = 0b01100 → -lanes → 0b10100 → & → 0b00100
}

// 2. 移除某个 Lane
function removeLanes(set, subset) {
  return set & ~subset;
}

// 3. 合并 Lane
function mergeLanes(a, b) {
  return a | b;
}

// 4. 判断是否包含某个 Lane
function includesSomeLanes(a, b) {
  return (a & b) !== NoLanes;
}

// 5. Lane 转优先级
function lanesToEventPriority(lanes) {
  const lane = getHighestPriorityLane(lanes);
  if (lane === SyncLane) return DiscreteEventPriority;
  if (lane === InputContinuousLane) return ContinuousEventPriority;
  return DefaultEventPriority;
}
```

#### 从 expirationTime → Lane 的演进

```js
// React 17：expirationTime 模型
// 问题：连续多个 update 的 expirationTime 可能相同，无法区分「I/O 触发的更新」和「CPU 密集更新」

// React 18：Lane 模型
// 优势：
// 1. 位运算比数值比较更快
// 2. 可以同时表达多个优先级（批处理合并）
// 3. 用位掩码做批量操作非常方便
```

#### Lane 在调度中的应用

```js
function scheduleUpdateOnFiber(fiber, lane) {
  // 1. 从当前 Fiber 向上冒泡，给所有祖先节点标记 lane
  const root = markUpdateLaneFromFiberToRoot(fiber, lane);

  // 2. 确保 root 被调度
  ensureRootIsScheduled(root);

  // 3. 如果是 SyncLane，执行同步渲染
  if (lane === SyncLane) {
    performSyncWorkOnRoot(root);
  } else {
    // 异步 Lane → 交给 Scheduler
    ensureRootIsScheduled(root);
  }
}

function markUpdateLaneFromFiberToRoot(sourceFiber, lane) {
  let node = sourceFiber;
  let parent = sourceFiber.return;
  while (parent !== null) {
    // 每个祖先标记 childLanes，方便知道子节点有更新
    parent.childLanes = mergeLanes(parent.childLanes, lane);
    node = parent;
    parent = parent.return;
  }
  return node.stateNode; // 返回 FiberRoot
}
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| Lane 模型和 expirationTime 模型的区别？ | Lane 用位掩码更方便合并和分区，可以批量操作多个优先级 |
| getHighestPriorityLane 的原理？ | `lanes & -lanes` 位运算取最低位 1 |
| 为什么要给祖先 Fiber 标记 childLanes？ | 从根向下遍历时，可以跳过没有子节点更新的分支（性能优化） |

### 自测方式

1. 手动测试 Lanes 的位运算结果（& | ~ 等）
2. 模拟多种优先级的 setState 同时触发，观察执行顺序
3. 验证 getHighestPriorityLane 的正确性
4. 对比 ExpirationTime 和 Lane 在处理多个优先级时的差异

---

## 第11章：Commit 阶段与 DOM 操作

### 学习目标

1. 理解 Commit 阶段的三个子阶段
2. 掌握 DOM 操作的执行时机
3. 理解 Effect 链表和副作用的执行顺序
4. 理解 useLayoutEffect 在 commit 中的位置

### 核心知识点

#### Commit 三阶段概览

```
commitRoot(root)
  ├── commitBeforeMutationEffects()     // beforeMutation 子阶段
  │     └── 执行 getSnapshotBeforeUpdate（类组件）
  │
  ├── commitMutationEffects()           // mutation 子阶段
  │     ├── Placement → parentNode.appendChild()
  │     ├── Update → 更新 DOM 属性
  │     └── Deletion → parentNode.removeChild()
  │
  └── commitLayoutEffects()             // layout 子阶段
        ├── 执行 useLayoutEffect create
        └── 执行 componentDidMount/Update（类组件）
```

#### beforeMutation 阶段

```js
function commitBeforeMutationEffects(root, firstChild) {
  let fiber = firstChild;
  while (fiber !== null) {
    if (fiber.flags & Snapshot) {
      // 类组件：getSnapshotBeforeUpdate
      const instance = fiber.stateNode;
      const snapshot = instance.getSnapshotBeforeUpdate(
        fiber.memoizedProps,
        fiber.alternate.memoizedProps
      );
      instance.__reactInternalSnapshotBeforeUpdate = snapshot;
    }
    fiber = fiber.sibling;
  }
}
```

#### Mutation 阶段（核心 DOM 操作）

```js
function commitMutationEffects(root, firstChild) {
  let fiber = firstChild;
  while (fiber !== null) {
    // 1. 先递归处理子节点的删除（从下往上）
    const deletions = fiber.deletions;
    if (deletions !== null) {
      for (let i = 0; i < deletions.length; i++) {
        commitDeletion(root, deletions[i]);
      }
    }

    if (fiber.flags & Placement) {
      // 2. 插入 DOM
      commitPlacement(fiber);
      fiber.flags &= ~Placement;
    }

    if (fiber.flags & Update) {
      // 3. 更新 DOM 属性
      commitUpdate(fiber);
      fiber.flags &= ~Update;
    }

    fiber = fiber.sibling;
  }
}

function commitPlacement(finishedWork) {
  const parentFiber = getHostParentFiber(finishedWork);
  const parentDOM = parentFiber.stateNode;
  const before = getHostSibling(finishedWork); // 插入位置
  const dom = finishedWork.stateNode;

  if (before !== null) {
    parentDOM.insertBefore(dom, before);
  } else {
    parentDOM.appendChild(dom);
  }
}

function commitUpdate(finishedWork) {
  const domElement = finishedWork.stateNode;
  const newProps = finishedWork.memoizedProps;
  const oldProps = finishedWork.alternate !== null
    ? finishedWork.alternate.memoizedProps
    : {};

  // 更新 DOM 属性
  updateDOMProperties(domElement, newProps, oldProps);
}

function updateDOMProperties(dom, nextProps, lastProps) {
  // 1. 移除旧属性
  for (const propKey in lastProps) {
    if (propKey === 'children') continue;
    if (!(propKey in nextProps)) {
      if (propKey.startsWith('on')) {
        // 移除事件监听
        const eventType = propKey.toLowerCase().slice(2);
        dom.removeEventListener(eventType, lastProps[propKey]);
      } else {
        dom.removeAttribute(propKey);
      }
    }
  }

  // 2. 设置新属性
  for (const propKey in nextProps) {
    if (propKey === 'children') continue;
    if (nextProps[propKey] !== lastProps[propKey]) {
      if (propKey === 'style') {
        // 更新 style
        Object.assign(dom.style, nextProps[propKey]);
      } else if (propKey.startsWith('on')) {
        // 注册事件监听
        const eventType = propKey.toLowerCase().slice(2);
        dom.addEventListener(eventType, nextProps[propKey]);
      } else if (propKey === 'className') {
        dom.setAttribute('class', nextProps[propKey]);
      } else {
        dom.setAttribute(propKey, nextProps[propKey]);
      }
    }
  }
}

function commitDeletion(root, fiber) {
  // 递归卸载子树
  // 1. 先执行 useEffect cleanup
  // 2. 移除 DOM 节点
  // 3. 递归处理子 Fiber
}
```

#### Layout 阶段

```js
function commitLayoutEffects(finishedWork) {
  let fiber = finishedWork;
  while (fiber !== null) {
    if (fiber.flags & LayoutStatic) {
      // 执行 useLayoutEffect create
      // 如果是类组件，执行 componentDidMount/Update
    }
    fiber = fiber.sibling;
  }
}
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| Commit 三个阶段分别做什么？ | beforeMutation（快照）、mutation（DOM 操作）、layout（useLayoutEffect、生命周期） |
| 为什么 mutation 阶段不可中断？ | DOM 操作已经发生，中断会导致 UI 不一致 |
| useLayoutEffect 为什么在 layout 阶段执行？ | 需要在浏览器绘制前同步执行，避免闪烁 |
| Placement 节点的 DOM 插入怎么处理？ | 找到父 DOM 和兄弟 DOM，执行 insertBefore 或 appendChild |

### 自测方式

1. 打印 commit 三个阶段执行的函数和 Fiber 节点
2. 跟踪 DOM 属性更新前后的变化
3. 验证 Placement / Update / Deletion 三种操作的 DOM 结果
4. 验证 useLayoutEffect 在 DOM 更新后、浏览器绘制前执行

---

## 第12章：Concurrent Mode 特性

### 学习目标

1. 理解 Concurrent Mode 的核心思想
2. 手写 `startTransition` 的简化实现
3. 手写 `useTransition` 和 `useDeferredValue` 的简化实现
4. 理解 Suspense 的基本原理

### 核心知识点

#### Concurrent Mode vs Legacy Mode

```js
// Legacy（同步）模式
root.render(<App />);
// 一旦开始渲染就必须完成，长任务阻塞用户交互

// Concurrent 模式
root.render(<App />);
// 渲染可以被中断，优先处理用户交互等高优先级更新
```

#### startTransition 实现

```js
function startTransition(callback) {
  const previousTransition = ReactCurrentBatchConfig.transition;

  // 标记当前处于 transition 上下文
  ReactCurrentBatchConfig.transition = {};

  try {
    callback(); // 这期间的 setState 被标记为 TransitionLane（低优先级）
  } finally {
    ReactCurrentBatchConfig.transition = previousTransition;
  }
}

// dispatchSetState 中判断 Lane
function dispatchSetState(fiber, queue, action) {
  const lane = requestUpdateLane(fiber);
  // ...
}

function requestUpdateLane(fiber) {
  if (ReactCurrentBatchConfig.transition !== null) {
    // 在 transition 中 → 分配 TransitionLane（低优先级）
    return claimNextTransitionLane();
  }
  return SyncLane; // 同步 Lane
}
```

#### useTransition 实现

```js
function mountTransition() {
  const [isPending, setPending] = mountState(false);
  const hook = mountWorkInProgressHook();

  const start = (callback) => {
    setPending(true); // 标记开始

    const previousTransition = ReactCurrentBatchConfig.transition;
    ReactCurrentBatchConfig.transition = {};

    try {
      setPending(false); // 这批 setState 也是低优先级
      callback();         // 用户的 setState 也是低优先级
    } finally {
      ReactCurrentBatchConfig.transition = previousTransition;
    }
  };

  hook.memoizedState = start;
  return [isPending, start];
}

// 使用示例：
// const [isPending, startTransition] = useTransition();
// startTransition(() => { setQuery(newQuery); });
// {isPending && <Spinner />}
```

#### useDeferredValue 实现

```js
function mountDeferredValue(value) {
  const hook = mountWorkInProgressHook();
  hook.memoizedState = value;
  return value;
}

function updateDeferredValue(value) {
  const hook = updateWorkInProgressHook();
  const prevValue = hook.memoizedState;

  // 如果值变了但低优先级渲染还没完成 → 继续返回旧值
  // 实际实现中会触发一次低优先级渲染来更新到新值
  if (Object.is(value, prevValue)) {
    return prevValue;
  }

  // 标记需要低优先级更新
  // ...
  return prevValue; // 先返回旧值，等低优先级渲染完成后再变
}

// 使用场景：输入框搜索，输入时不阻塞用户输入，列表延迟更新
```

#### Suspense 基本原理

```js
// Suspense 的核心：捕获 Promise
function renderWithHooks(current, workInProgress, Component, props) {
  // ...调用组件
  let children;
  try {
    children = Component(props);
  } catch (thrownValue) {
    if (typeof thrownValue === 'object' && thrownValue !== null && typeof thrownValue.then === 'function') {
      // 是 Promise！→ 抛出到 Suspense 边界（throw 给 try-catch）
      throw thrownValue;
    }
    throw thrownValue; // 真实错误
  }
  return children;
}

// Suspense 组件：
// 1. 渲染 children
// 2. 如果子组件 throw Promise → 捕获
// 3. 显示 fallback
// 4. Promise resolve 后重新渲染 children
```

### 面试高频题

| 问题 | 答案要点 |
|------|---------|
| Concurrent Mode 解决了什么？ | 可中断渲染，让高优先级更新（用户输入）不被低优先级更新（数据加载）阻塞 |
| startTransition 做了什么？ | 将内部的 setState 标记为 TransitionLane（低优先级），可以被高优先级更新打断 |
| useDeferredValue 的使用场景？ | 搜索场景：输入框快速响应，搜索结果延迟更新 |
| Suspense 的原理？ | 子组件 throw Promise → 父组件 try-catch → 显示 fallback → resolve 后重新渲染 |

### 自测方式

1. 用 startTransition 包裹大数据列表更新，验证不阻塞输入框
2. 用 useTransition 获取 isPending 状态显示 loading
3. 用 useDeferredValue 实现搜索防抖效果
4. 用 Suspense + 模拟 Promise 实现数据加载骨架屏

---

## 附录

### 面试自查清单

| 章节 | 核心知识点 | 自检 ✓ |
|------|-----------|--------|
| 1 | JSX → createElement → VNode | ☐ |
| 2 | createRoot → FiberRoot → RootFiber | ☐ |
| 3 | Fiber 数据结构 + 双缓冲 + 遍历机制 | ☐ |
| 4 | Diff 三大策略 + 两轮遍历 + key 的作用 | ☐ |
| 5 | setState 批处理 + UpdateQueue + flushSync | ☐ |
| 6 | useState 实现 + Hook 链表 + 顺序依赖 | ☐ |
| 7 | useEffect 异步 vs useLayoutEffect 同步 + cleanup | ☐ |
| 8 | useRef 不变引用 + useMemo/useCallback 缓存 | ☐ |
| 9 | Scheduler 时间切片 + MessageChannel + shouldYield | ☐ |
| 10 | Lane 位掩码 + 优先级位运算 + childLanes | ☐ |
| 11 | Commit 三阶段 + DOM 操作 + effect 执行 | ☐ |
| 12 | startTransition + useDeferredValue + Suspense | ☐ |

### 常见面试题速答

**Q: React 18 相比 17 有哪些重大变化？**
- createRoot 替代 ReactDOM.render
- 自动批处理（批处理覆盖 setTimeout/Promise）
- Concurrent 特性（startTransition、useDeferredValue）
- Suspense 改进（支持 SSR 流式渲染）
- useId、useSyncExternalStore 等新 Hook

**Q: Virtual DOM 快在哪里？**
- 减少真实 DOM 操作次数（批量提交）
- diff 算法在 JS 层计算最小修改（O(n)复杂度）
- 跨平台抽象（React Native 也用的 VDOM）

**Q: Fiber 架构的核心改进？**
- 可中断的链表遍历替代不可中断的递归
- 双缓冲（current ↔ workInProgress）支持并发更新
- 优先级调度（Lane 模型）

**Q: setState 后发生了什么？**
1. 创建 Update 对象加入更新队列
2. 从当前 Fiber 向上冒泡标记 Lane
3. 调度更新（同步或异步）
4. render 阶段：beginWork + completeWork（diff + 生成 DOM）
5. commit 阶段：beforeMutation → mutation → layout

### 进阶学习资源

- [React 官方文档](https://react.dev)
- [React 源码](https://github.com/facebook/react)
- [Build your own React](https://pomb.us/build-your-own-react/)
- [React Technology Stack](https://github.com/facebook/react/tree/main/packages)

---

## 更新日志

| 日期 | 版本 | 内容 |
|------|------|------|
| 2026-06-24 | v1.0 | 初始版本，完成 12 章课程大纲和教案 |
