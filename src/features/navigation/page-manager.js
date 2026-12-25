/** Keep page nodes alive during the legacy migration; only one is attached. */
export function createPageManager(outlet) {
  const pages = new Map([...outlet.querySelectorAll('.view')].map(view => [view.id.slice(5), view]));
  const getElement = id => {
    const connected = document.getElementById(id);
    if (connected) return connected;
    for (const page of pages.values()) {
      if (page.id === id) return page;
      const node = page.querySelector(`#${CSS.escape(id)}`);
      if (node) return node;
    }
    return null;
  };
  function activate(name) {
    const page = pages.get(name);
    if (!page) return null;
    for (const other of pages.values()) {
      other.classList.remove('active');
      if (other !== page && other.isConnected) other.remove();
    }
    if (!page.isConnected) outlet.append(page);
    return page;
  }
  return { activate, getElement };
}
