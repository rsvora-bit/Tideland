/**
 * Shows new markup while keeping every element that is still there. Rebuilding a panel under the pointer
 * drops a click between press and release, and takes the keyboard focus away.
 */
export function patchMarkup(root: HTMLElement, html: string): void {
  const next = root.cloneNode(false) as HTMLElement; next.innerHTML = html; patchChildren(root, next);
}
function patchChildren(current: Node, next: Node): void {
  const before = [...current.childNodes], after = [...next.childNodes];
  after.forEach((node, i) => {
    const old = before[i];
    if (!old) current.appendChild(node);
    else if (old.nodeName !== node.nodeName) current.replaceChild(node, old);
    else if (old instanceof Element && node instanceof Element) { patchAttributes(old, node); patchChildren(old, node); }
    else if (old.nodeValue !== node.nodeValue) old.nodeValue = node.nodeValue;
  });
  for (const old of before.slice(after.length)) current.removeChild(old);
}
function patchAttributes(current: Element, next: Element): void {
  for (const name of current.getAttributeNames()) if (!next.hasAttribute(name)) current.removeAttribute(name);
  for (const name of next.getAttributeNames()) { const value = next.getAttribute(name)!; if (current.getAttribute(name) !== value) current.setAttribute(name, value); }
}
