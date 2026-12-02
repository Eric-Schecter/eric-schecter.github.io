customElements.define('film-gallery', class extends HTMLElement {
  connectedCallback() {
    window.eileenMusic?.pauseForVideo?.();
    this.observer = new IntersectionObserver(this.onVisibility, {
      root: this,
      threshold: 0.6,
    });
    this.querySelectorAll('.film-slide').forEach(slide => this.observer.observe(slide));
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.releaseVideo();
  }

  onVisibility = entries => {
    const centered = entries.find(entry => entry.intersectionRatio >= 0.6);
    if (centered) {
      const video = centered.target.querySelector('video');
      if (video && video === this.activeVideo) return;

      this.releaseVideo();
      if (!video) return;
      this.activeVideo = video;
      video.muted = false;
      video.src = video.dataset.video;
      const source = video.src;
      video.play().catch(error => {
        if (error.name !== 'NotAllowedError' || this.activeVideo !== video || video.src !== source) return;
        video.muted = true;
        return video.play().catch(() => {
          // The native play button is available if autoplay is blocked.
        });
      });
    } else if (entries.some(entry => entry.target.contains(this.activeVideo))) {
      this.releaseVideo();
    }
  };

  releaseVideo() {
    const video = this.activeVideo;
    if (!video) return;
    this.activeVideo = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
});
