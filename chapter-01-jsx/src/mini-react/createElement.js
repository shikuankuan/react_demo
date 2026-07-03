/**
 * =====================================================
 * 第 1 章 核心实现：createElement
 * =====================================================
 *
 * JSX 的本质是 createElement 调用的语法糖。
 * Babel 会将 JSX 编译为 createElement 调用：
 *
 *   <div id="app" className="box">Hello</div>
 *   ↓ 编译后 ↓
 *   MiniReact.createElement("div", { id: "app", className: "box" }, "Hello")
 *
 * createElement 返回的是一个普通的 JavaScript 对象 —— Virtual DOM 节点（VNode）。
 */

// ---------- Symbol 模拟（浏览器环境原生支持） ----------
const REACT_ELEMENT_TYPE = Symbol.for('react.element');
const REACT_FRAGMENT_TYPE = Symbol.for('react.fragment');

// ---------- 纯文本节点标记 ----------
// React 内部用这个标记来区分"用户写的字符串子元素"和 React 内部节点
const REACT_TEXT = Symbol.for('react.text');

// ---------- 辅助：处理文本子元素 ----------
function wrapTextChild(child) {
  if (typeof child === 'string' || typeof child === 'number') {
    return {
      $$typeof: REACT_ELEMENT_TYPE,
      type: REACT_TEXT,
      key: null,
      ref: null,
      props: { nodeValue: child, children: [] },
    };
  }
  if (typeof child === 'boolean' || child === null || child === undefined) {
    // React 不渲染 boolean / null / undefined 子元素
    return null;
  }
  return child;
}

// ---------- 辅助：扁平化 children ----------
// JSX 中 {arr.map(...)} 会产生嵌套数组，需要拍平
function flattenChildren(children) {
  const result = [];
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (Array.isArray(child)) {
      result.push(...flattenChildren(child));
    } else {
      result.push(child);
    }
  }
  return result;
}

// ---------- 核心：createElement ----------
/**
 * 创建 Virtual DOM 节点
 *
 * @param {string|Function|Symbol} type  - 元素类型
 *        - 'div' / 'span' 等宿主组件
 *        - App 等函数组件
 *        - REACT_FRAGMENT_TYPE 片段
 * @param {Object|null} config - 属性配置（含 key、ref）
 * @param {...any} children     - 子元素
 * @returns {Object} VNode
 */
export function createElement(type, config, ...children) {
  // ===== 第 1 步：提取 key 和 ref（React 内部属性，不传给 DOM） =====
  let key = null;
  let ref = null;

  if (config != null) {
    if (config.key !== undefined) {
      key = '' + config.key; // key 统一转字符串
    }
    if (config.ref !== undefined) {
      ref = config.ref;
      if (__DEV__) {
        // 开发环境校验 ref 类型
        if (typeof ref !== 'function' && typeof ref !== 'object') {
          console.error(
            'createElement: ref 必须是函数或 { current: any } 对象，收到了 ' + typeof ref
          );
        }
      }
    }
  }

  // ===== 第 2 步：构建 props 对象 =====
  const props = {};

  if (config != null) {
    // 把 config 中除了 key/ref/__source/__self 之外的属性放入 props
    for (const propName in config) {
      if (
        config.hasOwnProperty(propName) &&
        propName !== 'key' &&
        propName !== 'ref' &&
        propName !== '__source' &&
        propName !== '__self'
      ) {
        props[propName] = config[propName];
      }
    }
  }

  // ===== 第 3 步：处理 children =====
  // 扁平化 + 文本包装
  const flatChildren = flattenChildren(children);
  const wrappedChildren = flatChildren.map(wrapTextChild).filter(Boolean);

  if (wrappedChildren.length === 0) {
    props.children = [];
  } else if (wrappedChildren.length === 1) {
    props.children = wrappedChildren[0]; // 单个孩子不放数组（React 优化）
  } else {
    props.children = wrappedChildren;
  }

  // ===== 第 4 步：返回 VNode（Virtual DOM 节点） =====
  const vnode = {
    $$typeof: REACT_ELEMENT_TYPE, // 防 XSS 注入的标记
    type,                         // div / span / App / Fragment
    key,                          // diff 算法的优化标识
    ref,                          // 真实 DOM 引用
    props,                        // 所有属性 + children
    _owner: null,                 // 调试用的组件引用（简化版省略）
  };

  // 开发环境冻结 VNode，防止意外修改
  if (__DEV__) {
    Object.freeze(vnode);
    Object.freeze(vnode.props);
  }

  return vnode;
}

// ---------- Fragment 符号导出 ----------
export const Fragment = REACT_FRAGMENT_TYPE;

// ---------- 辅助：判断是否为 VNode ----------
export function isValidElement(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    obj.$$typeof === REACT_ELEMENT_TYPE
  );
}

// ---------- 辅助：vnode 类型检测工具函数 ----------
export function isHostElement(vnode) {
  return typeof vnode.type === 'string';
}
export function isFunctionComponent(vnode) {
  return typeof vnode.type === 'function';
}
export function isFragment(vnode) {
  return vnode.type === REACT_FRAGMENT_TYPE;
}
export function isTextElement(vnode) {
  return vnode.type === REACT_TEXT;
}

// ---------- 运行环境标记 ----------
// Vite 通过 define 注入 __DEV__，非 Vite 环境（如直接 node 运行）兜底为 true
const __DEV__ =
  typeof globalThis !== 'undefined' && globalThis.__DEV__ !== undefined
    ? globalThis.__DEV__
    : true;
