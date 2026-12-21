/** Svelte action: move a node to document.body once mounted (keeps Svelte reactivity). */
export function portal(node: HTMLElement, target: HTMLElement | string = "body") {
  const parent = typeof target === "string" ? document.querySelector(target) : target;
  parent?.appendChild(node);
  return {
    destroy() {
      node.remove();
    }
  };
}
