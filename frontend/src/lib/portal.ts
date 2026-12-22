function mountPortal(node: HTMLElement, target: HTMLElement | string): () => void {
  const parent = typeof target === "string" ? document.querySelector(target) : target;
  parent?.appendChild(node);
  return () => {
    node.remove();
  };
}

/** Svelte action: move a node to document.body once mounted (keeps Svelte reactivity). */
export function portal(node: HTMLElement, target: HTMLElement | string = "body") {
  const destroy = mountPortal(node, target);
  return { destroy };
}

/** Svelte attachment: move a node to document.body once mounted (keeps Svelte reactivity). */
export function portalAttachment(node: HTMLElement) {
  return mountPortal(node, "body");
}
