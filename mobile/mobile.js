(function () {
  // Proper mobile viewport with safe-area support
  var meta = document.querySelector('meta[name="viewport"]');
  if (meta) meta.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    document.body.classList.add('pointer-focus-muted');

    // Build top header
    var header = document.createElement('div');
    header.className = 'hg-mobile-header';
    header.innerHTML =
      '<button type="button" class="hg-mh-btn hg-mh-menu" aria-label="菜单">☰</button>' +
      '<div class="hg-mh-title" id="hg-mh-title">红果短剧</div>' +
      '<button type="button" class="hg-mh-btn" data-hg-go="search">找剧</button>' +
      '<button type="button" class="hg-mh-btn" data-hg-go="account">我的</button>';
    document.body.appendChild(header);

    var backdrop = document.createElement('div');
    backdrop.className = 'hg-mobile-backdrop';
    document.body.appendChild(backdrop);

    function closeDrawer() { document.body.classList.remove('hg-drawer-open'); }
    function toggleDrawer() { document.body.classList.toggle('hg-drawer-open'); }

    header.querySelector('.hg-mh-menu').addEventListener('click', function (e) {
      e.stopPropagation(); toggleDrawer();
    });
    backdrop.addEventListener('click', closeDrawer);

    function goPage(page) {
      var btn = document.querySelector('.sidebar [data-page="' + page + '"]');
      if (btn) btn.click();
      closeDrawer();
    }
    header.querySelector('[data-hg-go="search"]').addEventListener('click', function () { goPage('search'); });
    header.querySelector('[data-hg-go="account"]').addEventListener('click', function () { goPage('account'); });

    // Sync header title with active sidebar item; close drawer after choosing a nav item
    function syncTitle() {
      var active = document.querySelector('.sidebar .side-item.is-active');
      var title = document.getElementById('hg-mh-title');
      if (active && title) {
        var label = active.getAttribute('aria-label') || (active.querySelector('span:last-child') || {}).textContent || active.textContent;
        title.textContent = label.trim().slice(0, 12);
      }
    }
    document.querySelectorAll('.sidebar [data-page]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeDrawer();
        setTimeout(syncTitle, 60);
      });
    });
    // Also catch delegated clicks inside sidebar (in case listeners attached by app)
    document.querySelector('.sidebar').addEventListener('click', function () {
      setTimeout(function () { closeDrawer(); syncTitle(); }, 80);
    });

    var obs = new MutationObserver(syncTitle);
    obs.observe(document.querySelector('.sidebar'), { attributes: true, attributeFilter: ['class'], subtree: true });

    // Escape closes drawer
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
  });
})();


/* ---- Episode swipe & landscape controls ---- */
(function () {
  function init() {
    var hero = document.getElementById('hero');
    var shell = document.querySelector('.app-shell') || document.body;
    if (!hero || !shell) return;

    var bar = document.createElement('div');
    bar.className = 'hg-ep-bar';
    bar.innerHTML = '<button type="button" class="hg-ep-btn" data-dir="-1" aria-label="上一集">上一集</button>' +
                    '<button type="button" class="hg-ep-btn" data-dir="1" aria-label="下一集">下一集</button>';
    var mb = document.createElement('button'); mb.type='button'; mb.className='hg-ep-menu'; mb.setAttribute('aria-label','菜单'); mb.textContent='☰'; bar.insertBefore(mb, bar.firstChild); hero.appendChild(bar);

    var toast = document.createElement('div');
    toast.className = 'hg-ep-toast';
    hero.appendChild(toast);
    var toastTimer = null;
    function showToast(txt) {
      toast.textContent = txt;
      toast.classList.add('is-show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('is-show'); }, 900);
    }

    function focusFeed() {
      var f = document.getElementById('hero-feed-focus');
      if (f) { try { f.focus({ preventScroll: true }); } catch (e) { try { f.focus(); } catch (_) {} } }
    }

    var lastStep = 0;
    function stepEpisode(dir) {
      var now = Date.now();
      if (now - lastStep < 600) return false;
      lastStep = now;
      var mode = shell.getAttribute('data-mode') || 'recommend';
      var addedCinema = false;
      if (mode === 'recommend' && !shell.classList.contains('is-cinema')) {
        shell.classList.add('is-cinema');
        addedCinema = true;
      }
      focusFeed();
      var key = dir > 0 ? 'ArrowDown' : 'ArrowUp';
      var kc = dir > 0 ? 40 : 38;
      var ev = new KeyboardEvent('keydown', { key: key, code: key, keyCode: kc, which: kc, bubbles: true, cancelable: true });
      document.dispatchEvent(ev);
      if (addedCinema) shell.classList.remove('is-cinema');
      showToast(dir > 0 ? '下一集' : '上一集');
      return true;
    }
    window.__hgStepEpisode = stepEpisode;

    bar.addEventListener('click', function (e) {
      if (e.target.closest('.hg-ep-menu')) { e.preventDefault(); e.stopPropagation(); var mh = document.querySelector('.hg-mh-menu'); if (mh) mh.click(); return; }
      var b = e.target.closest('.hg-ep-btn');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      stepEpisode(Number(b.getAttribute('data-dir')));
    });
    bar.addEventListener('touchstart', function (e) { e.stopPropagation(); }, false);

    var start = null, swiping = false, suppressClickUntil = 0;
    function onButton(target) {
      return !!(target && target.closest && target.closest('button, input, textarea, select, a, .bottom-controls, .round-action, .hg-ep-bar, .modal, dialog'));
    }

    hero.addEventListener('touchstart', function (e) {
      start = null; swiping = false;
      if (document.body.classList.contains('hg-drawer-open') || e.touches.length !== 1 || onButton(e.target)) return;
      var t = e.touches[0];
      start = { x: t.clientX, y: t.clientY, at: Date.now() };
    }, true);

    hero.addEventListener('touchmove', function (e) {
      if (!start || e.touches.length !== 1) return;
      var t = e.touches[0];
      var dy = t.clientY - start.y, dx = t.clientX - start.x;
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.2) {
        swiping = true;
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
      }
    }, { capture: true, passive: false });

    hero.addEventListener('touchend', function (e) {
      var s = start; start = null;
      if (!s || !swiping || !e.changedTouches.length) { swiping = false; return; }
      swiping = false;
      var t = e.changedTouches[0];
      var dy = t.clientY - s.y, dx = t.clientX - s.x;
      if (Date.now() - s.at > 1600 || Math.abs(dy) < 60 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
      if (e.cancelable) e.preventDefault();
      e.stopImmediatePropagation();
      e.stopPropagation();
      suppressClickUntil = Date.now() + 450;
      stepEpisode(dy < 0 ? 1 : -1);
    }, true);

    hero.addEventListener('touchcancel', function () { start = null; swiping = false; }, true);
    hero.addEventListener('click', function (e) {
      if (Date.now() < suppressClickUntil) {
        e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
      }
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();


/* ---- hg-tap-seek-v1 ---- */
(function () {
  function isMobilePlayerViewport() {
    return window.innerWidth <= 768 || (window.innerHeight <= 540 && window.innerWidth > window.innerHeight);
  }
  function fmt(t) {
    t = Math.max(0, Math.floor(Number(t) || 0));
    var m = Math.floor(t / 60), s = t % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }
  function init() {
    var hero = document.getElementById('hero');
    var shell = document.querySelector('.app-shell');
    var video = document.getElementById('hero-video');
    var progress = document.getElementById('control-progress');
    if (!hero || !shell || !video || !progress || window.__hgTapSeekInit) return;
    window.__hgTapSeekInit = true;

    if (!progress.querySelector('.hg-seek-thumb')) {
      var th = document.createElement('i');
      th.className = 'hg-seek-thumb';
      progress.appendChild(th);
    }
    var thumb = progress.querySelector('.hg-seek-thumb');

    var bubble = document.createElement('div');
    bubble.className = 'hg-seek-bubble';
    bubble.style.display = 'none';
    document.body.appendChild(bubble);

    var flash = document.createElement('div');
    flash.className = 'hg-tap-flash';
    flash.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
    hero.appendChild(flash);
    var flashTimer = null;
    function showFlash(paused) {
      flash.classList.toggle('is-pause', paused);
      flash.innerHTML = paused
        ? '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
      flash.classList.add('is-show');
      clearTimeout(flashTimer);
      flashTimer = setTimeout(function () { flash.classList.remove('is-show'); }, 620);
    }

    function pingNativeReveal() {
      try {
        var ev = window.PointerEvent
          ? new PointerEvent('pointermove', { bubbles: true, cancelable: true })
          : new MouseEvent('pointermove', { bubbles: true, cancelable: true });
        hero.dispatchEvent(ev);
      } catch (e) {}
    }

    function revealControlsOnly() {
      var wasHidden = shell.classList.contains('is-controls-hidden');
      if (wasHidden) shell.classList.remove('is-controls-hidden');
      pingNativeReveal();
      if (wasHidden) {
        setTimeout(function () {
          if (!video.paused && isPlaybackSurface()) shell.classList.add('is-controls-hidden');
        }, 4800);
      }
    }

    function togglePlay() {
      var f = document.getElementById('hero-feed-focus');
      if (f) { f.click(); return; }
      var b = document.querySelector('.playback-buttons [data-action="pause"]');
      if (b) b.click();
    }

    function isPlaybackSurface() {
      var mode = shell.getAttribute('data-mode');
      if (shell.classList.contains('is-cinema') || mode === 'player') return true;
      var r = hero.getBoundingClientRect();
      return r.height >= 300 && r.bottom > 0 && r.top < window.innerHeight;
    }

    var suppressTapUntil = 0;
    window.__hgSuppressTap = function (ms) { suppressTapUntil = Math.max(suppressTapUntil, Date.now() + (ms || 450)); };

    hero.addEventListener('click', function (e) {
      if (!isMobilePlayerViewport() || !isPlaybackSurface()) return;
      if (Date.now() < suppressTapUntil) return;
      if (document.body.classList.contains('hg-drawer-open')) return;
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('#hero-feed-focus')) return; // programmatic toggle source — never recurse
      if (t.closest('button, input, textarea, select, a, .bottom-controls, .round-action, .right-actions, .hg-ep-bar, .top-bar, .hg-mobile-header, .modal, dialog')) return;
      e.preventDefault();
      e.stopPropagation();
      if (shell.classList.contains('is-controls-hidden')) {
        revealControlsOnly();
      } else {
        togglePlay();
        showFlash(video.paused);
      }
      pingNativeReveal();
    }, false);

    // Progress bar touch scrub (tap-to-seek + drag-to-seek)
    var scrub = null;
    function ratioFromX(x) {
      var r = progress.getBoundingClientRect();
      return Math.max(0, Math.min(1, (x - r.left) / Math.max(1, r.width)));
    }
    function paintScrub(pct, clientX) {
      var dur = Number(video.duration) || 0;
      progress.querySelector('span') && (progress.querySelector('span').style.width = (pct * 100).toFixed(2) + '%');
      if (thumb) thumb.style.left = (pct * 100).toFixed(2) + '%';
      if (dur) {
        bubble.textContent = fmt(pct * dur) + ' / ' + fmt(dur);
        var r = progress.getBoundingClientRect();
        bubble.style.left = Math.max(46, Math.min(window.innerWidth - 46, r.left + pct * r.width)) + 'px';
        bubble.style.top = Math.max(40, r.top - 24) + 'px';
        bubble.style.display = 'block';
      }
    }
    function commitSeek(pct) {
      var dur = Number(video.duration) || 0;
      if (!dur || progress.disabled) return false;
      var r = progress.getBoundingClientRect();
      var targetX = r.left + pct * r.width;
      var before = video.currentTime || 0;
      var target = Math.max(0, Math.min(pct * dur, Math.max(0, dur - 0.25)));
      var ev = new MouseEvent('click', { clientX: targetX, clientY: r.top + r.height / 2, detail: 1, bubbles: true, cancelable: true });
      progress.dispatchEvent(ev);
      if (Math.abs((video.currentTime || 0) - target) > 3) {
        try { video.currentTime = target; } catch (e) {}
      }
      pingNativeReveal();
      return true;
    }

    progress.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      e.preventDefault();
      e.stopPropagation();
      suppressTapUntil = Date.now() + 500;
      var t = e.touches[0];
      scrub = { startX: t.clientX, startY: t.clientY, pct: ratioFromX(t.clientX), moved: false };
      progress.classList.add('hg-scrubbing');
      paintScrub(scrub.pct, t.clientX);
    }, { passive: false });

    progress.addEventListener('touchmove', function (e) {
      if (!scrub || e.touches.length !== 1) return;
      e.preventDefault();
      e.stopPropagation();
      suppressTapUntil = Date.now() + 500;
      var t = e.touches[0];
      if (Math.abs(t.clientX - scrub.startX) > 4 || Math.abs(t.clientY - scrub.startY) > 4) scrub.moved = true;
      scrub.pct = ratioFromX(t.clientX);
      paintScrub(scrub.pct, t.clientX);
    }, { passive: false });

    function endScrub(e) {
      if (!scrub) return;
      if (e && e.cancelable) { e.preventDefault(); e.stopPropagation(); }
      suppressTapUntil = Date.now() + 500;
      var pct = scrub.pct;
      scrub = null;
      progress.classList.remove('hg-scrubbing');
      bubble.style.display = 'none';
      commitSeek(pct);
    }
    progress.addEventListener('touchend', endScrub, { passive: false });
    progress.addEventListener('touchcancel', endScrub, { passive: false });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  setTimeout(init, 1500);
})();
