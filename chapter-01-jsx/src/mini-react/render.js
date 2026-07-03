/**
 * =====================================================
 * 第 1 章 核心实现：简易 render（用于验证 VNode → 真实 DOM）
 * =====================================================
 *
 * 这只是一个极简版 render，完整的 render/reconcile/commit
 * 将在第 2、3、4、11 章逐步展开。这里的目标是：
 *
 *   "让 VNode 在屏幕上显示出来，从而验证 createElement 是否正确"
 *
 * 实现方式：递归遍历 VNode 树 → 创建真实 DOM → 挂载到容器
 */

import {
  isHostElement,
  isTextElement,
  isFragment,
  isFunctionComponent,
} from './createElement';

/**
 * 将 VNode 渲染为真实 DOM 并挂载到容器
 *
 * @param {Object} vnode     - createElement 返回的 VNode
 * @param {HTMLElement} container - 挂载目标 DOM 节点
 */
export function render(vnode, container) {
  // 清空容器
  container.innerHTML = '';

  // 创建真实 DOM
  const dom = createDOM(vnode);

  // 挂载
  if (dom) {
    container.appendChild(dom);
  }
}

/**
 * 递归创建真实 DOM 节点（深度优先）
 */
function createDOM(vnode) {
  if (vnode == null || typeof vnode === 'boolean') {
    return null;
  }

  // ----- 文本节点 -----
  if (isTextElement(vnode)) {
    return document.createTextNode(vnode.props.nodeValue);
  }

  // ----- Fragment -----
  if (isFragment(vnode)) {
    const fragment = document.createDocumentFragment();
    mountChildren(vnode, fragment);
    return fragment;
  }

  // ----- 函数组件 -----
  if (isFunctionComponent(vnode)) {
    // 执行函数组件得到新的 VNode
    const componentVNode = vnode.type(vnode.props);
    return createDOM(componentVNode);
  }

  // ----- 宿主元素（div、span 等）-----
  if (isHostElement(vnode)) {
    const dom = document.createElement(vnode.type);

    // 设置 DOM 属性
    setDOMProperties(dom, vnode.props);

    // 递归挂载子节点
    mountChildren(vnode, dom);

    return dom;
  }

  return null;
}

/**
 * 递归挂载所有的子 VNode 到父 DOM
 */
function mountChildren(vnode, parentDOM) {
  const children = Array.isArray(vnode.props.children)
    ? vnode.props.children
    : [vnode.props.children];

  children.forEach((child) => {
    if (child) {
      const childDOM = createDOM(child);
      if (childDOM) {
        parentDOM.appendChild(childDOM);
      }
    }
  });
}

/**
 * 设置 DOM 属性
 */
function setDOMProperties(dom, props) {
  for (const key in props) {
    if (key === 'children') continue;

    // 事件处理：onClick → click
    if (key.startsWith('on')) {
      const eventType = key.slice(2).toLowerCase();
      dom.addEventListener(eventType, props[key]);
      continue;
    }

    // 样式
    if (key === 'style' && typeof props[key] === 'object') {
      Object.assign(dom.style, props[key]);
      continue;
    }

    // className → class
    if (key === 'className') {
      dom.setAttribute('class', props[key]);
      continue;
    }

    // htmlFor → for
    if (key === 'htmlFor') {
      dom.setAttribute('for', props[key]);
      continue;
    }

    // 其他属性
    dom.setAttribute(key, props[key]);
  }
}
