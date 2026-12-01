(() => {
  'use strict';

  function startInstrument() {
    const canvas = document.querySelector('#chip');
    if (!window.SiliconInstrument) return;
    let model;
    try { model = window.SiliconInstrument.mount(canvas); }
    catch { return; }
    if (!model) return;

    document.querySelector('#static-chip').style.display = 'none';
    document.documentElement.classList.add('can-inspect');
    const track = document.querySelector('.hero-track');
    const frame = document.querySelector('.hero-frame');
    const controls = document.querySelector('.layer-controls');
    const slider = document.querySelector('#layers');
    const output = document.querySelector('#layer-value');
    const button = document.querySelector('#motion');
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    let paused = preference.matches;
    let inView = true;
    let scheduled = false;
    controls.hidden = false;

    function setLayers(value) {
      const amount = Math.min(100, Math.max(0, Math.round(value)));
      model.setExpansion(amount / 100);
      slider.value = String(amount);
      slider.style.setProperty('--filled', amount + '%');
      output.value = String(amount).padStart(2, '0') + '%';
    }
    function syncMotion() {
      model.setPaused(paused || !inView || document.hidden);
      button.setAttribute('aria-pressed', String(paused));
      button.setAttribute('aria-label', paused ? 'Resume animation' : 'Pause animation');
      button.title = button.getAttribute('aria-label');
    }
    function readScroll() {
      scheduled = false;
      const travel = track.offsetHeight - frame.offsetHeight;
      if (paused || preference.matches || travel < 1) return;
      setLayers(-100 * track.getBoundingClientRect().top / travel);
    }
    function scheduleScroll() {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(readScroll);
      }
    }
    slider.addEventListener('input', () => setLayers(Number(slider.value)));
    button.addEventListener('click', () => {
      paused = !paused;
      syncMotion();
    });
    preference.addEventListener('change', () => {
      paused = preference.matches;
      syncMotion();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        inView = entries[0].isIntersecting;
        syncMotion();
      }).observe(frame);
    }
    document.addEventListener('visibilitychange', syncMotion);
    window.addEventListener('scroll', scheduleScroll, { passive: true });
    window.addEventListener('resize', scheduleScroll);
    syncMotion();
    readScroll();
  }

  async function loadActivity() {
    const message = document.querySelector('#feed-message');
    const list = document.querySelector('#feed-list');
    const source = document.querySelector('#feed-source');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    message.textContent = 'Reading public activity from GitHub…';
    try {
      const response = await fetch('https://api.github.com/users/Ryan-hasi/repos?type=owner&sort=pushed&direction=desc&per_page=100', {
        headers: { Accept: 'application/vnd.github+json' },
        signal: controller.signal
      });
      if (!response.ok) throw new Error('Activity unavailable');
      const repos = await response.json();
      const latest = repos.filter(repo => !repo.fork && repo.pushed_at && repo.owner?.login.toLowerCase() === 'ryan-hasi').slice(0, 3);
      const dateFormat = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
      const updates = document.createDocumentFragment();
      for (const repo of latest) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        const name = document.createElement('span');
        const date = document.createElement('time');
        link.href = 'https://github.com/Ryan-hasi/' + encodeURIComponent(repo.name);
        name.textContent = repo.name;
        date.dateTime = repo.pushed_at;
        date.textContent = dateFormat.format(new Date(repo.pushed_at));
        link.append(name, date);
        item.append(link);
        updates.append(item);
      }
      list.replaceChildren(updates);
      source.textContent = 'GitHub API · UTC';
      list.hidden = !latest.length;
      message.hidden = Boolean(latest.length);
      if (!latest.length) message.textContent = 'No public project pushes found.';
    } catch {
      message.hidden = true;
    } finally {
      clearTimeout(timer);
    }
  }

  startInstrument();
  if ('IntersectionObserver' in window) {
    const feedObserver = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      feedObserver.disconnect();
      loadActivity();
    }, { rootMargin: '240px' });
    feedObserver.observe(document.querySelector('#activity'));
  } else {
    loadActivity();
  }
})();
