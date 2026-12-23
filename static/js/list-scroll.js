let stopLoading = () => {};

// Hugo supplies the first category's paginated list. Narrow each batch by the rest.
function setupCategories(list, grid, pagination) {
  const nav = list.querySelector('.blog-categories');
  if (!nav) return null;
  const all = nav.querySelector('a');
  const links = [...nav.querySelectorAll('a[data-category]')];
  const urls = new Map(links.map(a => [a.dataset.category, a.href]));
  const primary = nav.dataset.category;
  const extras = new URLSearchParams(location.search).getAll('tag');
  const selected = [...new Set([primary, ...extras].filter(id => urls.has(id)))];

  function withTags(href, tags) {
    const url = new URL(href, location.href);
    url.searchParams.delete('tag');
    for (const tag of tags) url.searchParams.append('tag', tag);
    return url.href;
  }

  if (selected.length) all.removeAttribute('aria-current');
  for (const link of links) {
    const id = link.dataset.category;
    const active = selected.includes(id);
    const [first, ...rest] = active ? selected.filter(tag => tag !== id) : [...selected, id];
    link.href = withTags(urls.get(first) || all.href, rest);
    if (active) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
    link.title = active ? '取消选择' : '选择标签，可多选（同时满足）';
  }

  const additional = selected.filter(id => id !== primary);
  if (!additional.length) return null;
  const order = list.querySelector('.blog-order a');
  order.href = withTags(order.href, additional);
  if (pagination) pagination.dataset.blogStart = withTags(pagination.dataset.blogStart, additional);

  grid.querySelector(':scope > p')?.remove();
  return function applyTags(hasNext) {
    for (const card of grid.querySelectorAll('.blog-card')) {
      const tags = card.dataset.categories.split(' ');
      if (!additional.every(tag => tags.includes(tag))) card.remove();
    }
    const empty = !grid.querySelector('.blog-card');
    list.querySelector('[data-blog-empty]').hidden = !empty || hasNext;
    for (const link of pagination?.querySelectorAll('a') || []) {
      link.href = withTags(link.href, additional);
    }
  };
}

function initializeListScroll() {
  stopLoading();
  stopLoading = () => {};

  const list = document.querySelector('[data-blog-scroll], [data-scroll-list]');
  if (!list) return;
  const grid = list.querySelector('.blog-card-grid, [data-scroll-grid]');
  if (!grid) return;
  const batches = [...grid.querySelectorAll('template[data-batch]')];
  const appendBatch = () => {
    const batch = batches.shift();
    batch.replaceWith(batch.content);
  };
  const filter = list.querySelector('.origin-filter');
  const pagination = list.querySelector('.blog-pagination');
  const applyTags = setupCategories(list, grid, pagination);
  applyTags?.(!!pagination?.querySelector('[data-blog-next]'));
  const manual = new URL(location.href).searchParams.has('manual');
  const canObserve = 'IntersectionObserver' in window;
  if (filter && (!pagination || (canObserve && !manual))) {
    filter.hidden = false;
    filter.onclick = event => {
      const button = event.target.closest('button[data-filter]');
      if (!button || button.disabled) return;
      list.dataset.filter = button.dataset.filter;
      for (const option of filter.querySelectorAll('button')) {
        option.setAttribute('aria-pressed', String(option === button));
      }
    };
  }
  if (!canObserve) {
    while (batches.length) appendBatch();
    return;
  }
  const isBlog = list.hasAttribute('data-blog-scroll');

  if (!batches.length && (!pagination || manual)) return;
  if (Number(pagination?.dataset.blogPage) > 1) {
    location.replace(pagination.dataset.blogStart);
    return;
  }

  const next = pagination?.querySelector('[data-blog-next]');
  if (!batches.length && !next) return;

  const status = list.querySelector('[data-blog-status]');
  if (pagination) pagination.hidden = true;
  const controller = new AbortController();

  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) loadNextPage();
  }, { rootMargin: '0px 0px 200px' });

  stopLoading = () => {
    observer.disconnect();
    controller.abort();
  };

  let loading = false;

  async function loadNextPage() {
    if (loading || !list.isConnected) return;
    loading = true;
    observer.disconnect();
    if (batches.length) {
      appendBatch();
      loading = false;
      if (batches.length) observer.observe(status);
      return;
    }
    status.textContent = isBlog ? '正在加载文章…' : 'Loading…';

    try {
      const response = await fetch(next.href, { signal: controller.signal });
      if (!response.ok) throw new Error('Blog page unavailable');
      const documentFragment = new DOMParser().parseFromString(await response.text(), 'text/html');
      const incomingList = documentFragment.querySelector('[data-blog-scroll], [data-scroll-list]');
      const cards = incomingList?.querySelectorAll('.blog-card-grid > .blog-card, [data-scroll-grid] > article');
      const following = incomingList?.querySelector('[data-blog-next]');
      if (!cards?.length) throw new Error('Missing blog page content');
      if (!list.isConnected || controller.signal.aborted) return;

      grid.append(...cards);

      if (following) {
        next.href = new URL(following.getAttribute('href'), response.url).href;
        status.textContent = '';
        observer.observe(status);
      } else {
        status.textContent = isBlog ? '已加载全部文章' : '';
      }
      applyTags?.(!!following);
      if (applyTags && !grid.childElementCount) status.textContent = '';
    } catch (error) {
      if (error.name !== 'AbortError') {
        pagination.hidden = false;
        status.textContent = isBlog ? '自动加载失败，可打开下一页' : 'Open the next page to continue.';
      }
    } finally {
      loading = false;
    }
  }

  observer.observe(status);
}

initializeListScroll();
document.addEventListener('pjax:success', initializeListScroll);
