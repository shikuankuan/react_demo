/**
 * =====================================================
 * MiniReact 入口：导出 createElement + render
 * =====================================================
 */

import { createElement, Fragment, isValidElement, isHostElement, isTextElement, isFunctionComponent, isFragment } from './createElement';
import { render } from './render';

const MiniReact = {
  createElement,
  Fragment,
  render,
  isValidElement,
  // 工具函数（调试用）
  isHostElement,
  isTextElement,
  isFunctionComponent,
  isFragment,
};

// 挂到 window 上方便控制台直接调试
if (typeof window !== 'undefined') {
  window.MiniReact = MiniReact;
}

export { createElement, Fragment, render, isValidElement };
export default MiniReact;
