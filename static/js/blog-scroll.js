let stopLoading = () => {};

function initializeBlogScroll() {
  stopLoading();
  stopLoading = () => {};

  const blog = document.querySelector('[data-blog-scroll]');
  if (!blog || !('IntersectionObserver' in window)) return;

  const grid = blog.querySelector('.blog-card-grid');
  const pagination = blog.querySelector('.blog-pagination');
  if (!pagination || new URL(location.href).searchParams.has('manual')) return;
  if (Number(pagination.dataset.blogPage) > 1) {
    location.replace(pagination.dataset.blogStart);
    return;
  }

  const next = pagination.querySelector('[data-blog-next]');
  if (!grid || !next) return;

  const status = blog.querySelector('[data-blog-status]');
  pagination.hidden = true;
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
    if (loading || !blog.isConnected) return;
    loading = true;
    observer.disconnect();
    status.textContent = '正在加载文章…';

    try {
      const response = await fetch(next.href, { signal: controller.signal });
      if (!response.ok) throw new Error('Blog page unavailable');
      const documentFragment = new DOMParser().parseFromString(await response.text(), 'text/html');
      const incomingBlog = documentFragment.querySelector('[data-blog-scroll]');
      const cards = incomingBlog?.querySelectorAll('.blog-card-grid > .blog-card');
      const following = incomingBlog?.querySelector('[data-blog-next]');
      if (!cards?.length) throw new Error('Missing blog page content');
      if (!blog.isConnected || controller.signal.aborted) return;

      grid.append(...cards);

      if (following) {
        next.href = new URL(following.getAttribute('href'), response.url).href;
        status.textContent = '';
        observer.observe(status);
      } else {
        status.textContent = '已加载全部文章';
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        pagination.hidden = false;
        status.textContent = '自动加载失败，可打开下一页';
      }
    } finally {
      loading = false;
    }
  }

  observer.observe(status);
}

initializeBlogScroll();
document.addEventListener('pjax:success', initializeBlogScroll);
