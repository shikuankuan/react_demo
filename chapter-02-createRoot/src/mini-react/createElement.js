/**
 * createElement — 与第1章完全相同，JSX 编译为目标
 *
 * JSX 编译：<div id="x">Hi</div>
 *   → MiniReact.createElement("div", {id:"x"}, "Hi")
 *   → 返回 VNode { $$typeof, type, key, ref, props }
 */

const REACT_ELEMENT_TYPE = Symbol.for('react.element');
const REACT_FRAGMENT_TYPE = Symbol.for('react.fragment');
const REACT_TEXT = Symbol.for('react.text');

function wrapTextChild(child) {
  if (typeof child === 'string' || typeof child === 'number') {
    return { $$typeof: REACT_ELEMENT_TYPE, type: REACT_TEXT, key: null, ref: null, props: { nodeValue: child, children: [] } };
  }
  if (typeof child === 'boolean' || child === null || child === undefined) return null;
  return child;
}

function flattenChildren(children) {
  const result = [];
  for (let i = 0; i < children.length; i++) {
    if (Array.isArray(children[i])) result.push(...flattenChildren(children[i]));
    else result.push(children[i]);
  }
  return result;
}

export function createElement(type, config, ...children) {
  let key = null;
  let ref = null;
  if (config != null) {
    if (config.key !== undefined) key = '' + config.key;
    if (config.ref !== undefined) ref = config.ref;
  }

  const props = {};
  if (config != null) {
    for (const k in config) {
      if (config.hasOwnProperty(k) && k !== 'key' && k !== 'ref' && k !== '__source' && k !== '__self') {
        props[k] = config[k];
      }
    }
  }

  const flat = flattenChildren(children);
  const wrapped = flat.map(wrapTextChild).filter(Boolean);
  if (wrapped.length === 0) props.children = [];
  else if (wrapped.length === 1) props.children = wrapped[0];
  else props.children = wrapped;

  return { $$typeof: REACT_ELEMENT_TYPE, type, key, ref, props, _owner: null };
}

export const Fragment = REACT_FRAGMENT_TYPE;

export function isHostElement(vnode) { return typeof vnode?.type === 'string'; }
export function isTextElement(vnode) { return vnode?.type === REACT_TEXT; }
export function isFunctionComponent(vnode) { return typeof vnode?.type === 'function'; }
export function isFragment(vnode) { return vnode?.type === REACT_FRAGMENT_TYPE; }
