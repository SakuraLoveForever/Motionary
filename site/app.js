/* Motionary · The gallery and each effect are independent static pages. */
'use strict';
(() => {
  const entries = Array.isArray(window.MOTIONARY) ? window.MOTIONARY : [];
  const main = document.querySelector('main');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const repo = 'https://github.com/SakuraLoveForever/Motionary';
  const savedKey = 'motionary.favorites.v1';
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const icons = {
    heart:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 20-8-7.3A5.1 5.1 0 0 1 12 6a5.1 5.1 0 0 1 8 6.7Z"/></svg>',
    search:'<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.6"/><path d="m13 13 4.2 4.2"/></svg>',
    copy:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 2h10v12H7V2Zm-4 4h2v10h8v2H3V6Z"/></svg>',
    expand:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 2h6v2H4v4H2V2Zm10 0h6v6h-2V4h-4V2ZM2 12h2v4h4v2H2v-6Zm14 0h2v6h-6v-2h4v-4Z"/></svg>',
    play:'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 3 11 7-11 7V3Z"/></svg>'
  };
  let favorites;
  try { favorites = new Set(JSON.parse(localStorage.getItem(savedKey) || '[]').filter(id => entries.some(e => e.id === id))); }
  catch { favorites = new Set(); }
  let query = '', category = '全部', routeId = 0, cleanups = [], hoverFrames = new Map(), toastTimer;
  const files = ['index.html', 'style.css', 'effect.js'];
  const sourceCache = new Map();
  const urlFor = (entry, file = 'index.html') => {
    const version = entry.id === 'eclipse' && file !== 'cover.webp' ? '?v=6' : '';
    return `./effects/${entry.id}/${file}${version}`;
  };
  const getRoute = () => {
    try { return decodeURIComponent(location.hash.slice(1)); }
    catch { return ''; }
  };
  function toast(message) {
    const el = document.querySelector('.toast');
    el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  function saveButton(entry) {
    return `<button type="button" class="save" data-save="${entry.id}" aria-pressed="${favorites.has(entry.id)}" aria-label="${favorites.has(entry.id) ? '取消收藏' : '收藏'}${esc(entry.name)}">${icons.heart}</button>`;
  }
  function toggleSave(id) {
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    let persisted = true;
    try { localStorage.setItem(savedKey, JSON.stringify([...favorites])); } catch { persisted = false; }
    if (getRoute() === 'favorites') renderCards(true);
    else document.querySelectorAll(`[data-save="${id}"]`).forEach(button => {
      const entry = entries.find(e => e.id === id);
      button.setAttribute('aria-pressed', String(favorites.has(id)));
      button.setAttribute('aria-label', (favorites.has(id) ? '取消收藏' : '收藏') + entry.name);
    });
    if (!persisted) toast('本次收藏已更新，浏览器未允许持久保存。');
  }
  function removePreviews() {
    hoverFrames.forEach(preview => { clearTimeout(preview.timer); clearTimeout(preview.action); preview.iframe?.remove(); });
    hoverFrames.clear();
  }
  function apiFor(iframe) {
    try { return iframe.contentWindow.eclipse || iframe.contentWindow.effect; } catch { return null; }
  }
  function preview(cover, entry) {
    if (reduced.matches || !pointer.matches || hoverFrames.has(entry.id)) return;
    const item = {};
    hoverFrames.set(entry.id, item);
    item.timer = setTimeout(() => {
      if (!hoverFrames.has(entry.id) || document.hidden) return;
      const iframe = document.createElement('iframe');
      iframe.src = urlFor(entry); iframe.className = 'preview-frame';
      iframe.title = entry.name + '动态预览'; iframe.tabIndex = -1; iframe.setAttribute('aria-hidden', 'true');
      item.iframe = iframe;
      // Eclipse starts on the same outward burst as its cover.
      if (entry.id !== 'eclipse') iframe.addEventListener('load', () => {
        item.action = setTimeout(() => {
          const api = apiFor(iframe);
          if (api && !reduced.matches) { if (api.toggle) api.toggle(); else api.play?.(); }
        }, 220);
      });
      cover.insertBefore(iframe, cover.querySelector('.cover-top'));
    }, 240);
  }
  function endPreview(id) {
    const item = hoverFrames.get(id);
    if (item) { clearTimeout(item.timer); clearTimeout(item.action); item.iframe?.remove(); hoverFrames.delete(id); }
  }
  function renderCards(onlySaved = false) {
    removePreviews();
    const q = query.trim().toLocaleLowerCase();
    const filtered = entries.filter(e => (!onlySaved || favorites.has(e.id)) && (category === '全部' || e.category === category) && (!q || [e.name, e.english, e.category, ...e.tags].join(' ').toLocaleLowerCase().includes(q)));
    document.querySelector('#result-count').textContent = `${String(filtered.length).padStart(2, '0')} 个特效`;
    const grid = document.querySelector('.cards');
    grid.innerHTML = filtered.length ? filtered.map(entry => `<article class="card" data-id="${entry.id}">
      <a class="cover" href="#effect/${entry.id}" aria-label="体验${esc(entry.name)}">
        <img src="${urlFor(entry, 'cover.webp')}" alt="${esc(entry.name)}的效果画面" width="800" height="600" ${entry.number === '001' ? 'fetchpriority="high"' : 'loading="lazy"'}>
        <div class="cover-top"><span class="tech">${esc(entry.tags[0])}</span><span class="preview-label">悬停预览</span></div><span class="cover-bottom" aria-hidden="true">↗</span>
      </a><div class="card-info"><div class="card-name"><span class="ordinal">${esc(entry.number)}</span><div><h2 class="card-title"><a href="#effect/${entry.id}">${esc(entry.name)}</a></h2><div class="card-sub">${esc(entry.english)} <span aria-hidden="true">·</span> ${esc(entry.category)}</div></div></div>${saveButton(entry)}</div></article>`).join('') : `<div class="empty"><p>${onlySaved && !favorites.size ? '还没有收藏。遇到喜欢的特效，点一下爱心。' : '没有找到匹配的特效，试试另一个关键词。'}</p><button type="button" id="clear-search">${onlySaved && !favorites.size ? '浏览全部特效' : '清除筛选'}</button></div>`;
    grid.querySelectorAll('[data-save]').forEach(button => button.addEventListener('click', () => toggleSave(button.dataset.save)));
    grid.querySelectorAll('.cover').forEach(cover => {
      const entry = entries.find(e => e.id === cover.closest('.card').dataset.id);
      cover.addEventListener('pointerenter', () => preview(cover, entry));
      cover.addEventListener('pointerleave', () => endPreview(entry.id));
    });
    document.querySelector('#clear-search')?.addEventListener('click', () => {
      if (onlySaved && !favorites.size) { location.hash = ''; return; }
      query = ''; category = '全部'; renderLibrary(onlySaved); document.querySelector('.search input').focus();
    });
  }
  function renderLibrary(onlySaved) {
    const categories = ['全部', ...new Set(entries.map(e => e.category))];
    const guide = pointer.matches && !reduced.matches ? '把指针移到封面上预览。<br>打开词条，调参数、看源码。' : '点开封面，亲手体验特效。<br>每个词条都能调参数、看源码。';
    main.innerHTML = `<section class="hero"><div><p class="eyebrow"><span class="live-dot"></span>MOTION + DICTIONARY / 动效词典</p><h1>${onlySaved ? '把喜欢，<span>留下来。</span>' : '动效，<span>正在发生。</span>'}</h1></div><div class="hero-note"><span>${onlySaved ? '收藏保存在当前浏览器，点爱心可取消。' : guide}</span><div class="hero-count"><b>${String(entries.length).padStart(3, '0')}</b><span>个词条 · 持续收录</span></div></div></section>
      <div class="toolbar"><div class="categories" role="group" aria-label="按特效类别筛选">${categories.map(c => `<button type="button" class="filter" data-category="${esc(c)}" aria-pressed="${category === c}">${esc(c)}</button>`).join('')}</div><label class="search">${icons.search}<input type="search" aria-label="搜索特效" placeholder="搜索名称、标签、技术…" value="${esc(query)}"><kbd aria-hidden="true">/</kbd></label></div>
      <div class="section-line"><span>${onlySaved ? 'YOUR COLLECTION / 我的收藏' : 'THE COLLECTION / 特效索引'}</span><span id="result-count"></span></div><section class="cards" aria-label="${onlySaved ? '收藏的特效' : '特效列表'}"></section>
      <div class="collection-note"><span>有想实现的效果？欢迎提供视频、网页或想法。</span><a href="${repo}/issues/new" target="_blank" rel="noopener noreferrer">提一个灵感 <span aria-hidden="true">↗</span></a></div>`;
    main.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => {
      category = button.dataset.category;
      main.querySelectorAll('[data-category]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      renderCards(onlySaved);
    }));
    main.querySelector('.search input').addEventListener('input', e => { query = e.target.value; renderCards(onlySaved); });
    renderCards(onlySaved);
  }
  function renderAbout() {
    main.innerHTML = `<section class="about"><img class="about-mark" src="./site/mark.svg" width="70" height="70" alt="Motionary"><p class="eyebrow" style="margin-top:30px">MOTION + DICTIONARY</p><h1>每一种动效，<br>都有自己的表达。</h1><p class="about-intro">Motionary 是一部可以动手体验的视觉词典。把收集到的灵感拆解、独立实现，再变成可交互、可调节、可复用的网页特效。</p><div class="about-grid"><div><h2>从想法到体验</h2><p>开关、文字、卡片、粒子、转场、3D……收录范围由好奇心决定。每一个词条都能单独打开，查看源码，也能成为下一个项目的起点。</p></div><div><h2>把来源记录清楚</h2><p>参考作品保留可确认的链接，作者未知时不作推断。代码和素材记录各自的来源及许可证，本站示例使用代码生成的视觉素材。</p></div></div><a class="outline-button" href="${repo}" target="_blank" rel="noopener noreferrer">在 GitHub 一起完善 Motionary <span aria-hidden="true">↗</span></a></section>`;
  }
  function controlValue(control, value = control.value) {
    return `${Number(value).toLocaleString('en-US', {maximumFractionDigits: 1})}${esc(control.unit || '')}`;
  }
  function renderDetail(entry) {
    const thisRoute = routeId;
    const actions = entry.id === 'eclipse'
      ? `<div class="eclipse-actions">
          <button class="primary" type="button" id="replay" disabled>${icons.play}重播日食</button>
          <button class="primary" type="button" id="play">切换深浅色</button>
        </div>`
      : `<button class="primary" type="button" id="play">${icons.play}播放动效</button>`;
    main.innerHTML = `<section class="detail-head"><a class="back" href="#"><span aria-hidden="true">←</span> 返回特效库</a><div class="detail-title-row"><div><h1><span class="ordinal">${esc(entry.number)}</span>${esc(entry.name)}</h1><p class="detail-English">${esc(entry.english)} / ${esc(entry.category)}</p></div><div class="detail-links">${saveButton(entry)}<a class="outline-button" aria-label="在 GitHub 查看${esc(entry.name)}" href="${repo}/tree/main/effects/${entry.id}" target="_blank" rel="noopener noreferrer"><span>GitHub</span> ↗</a><a class="outline-button" aria-label="独立打开${esc(entry.name)}" href="${urlFor(entry)}" target="_blank" rel="noopener noreferrer"><span>独立打开</span> ↗</a></div></div></section>
      <section class="workbench" aria-label="${esc(entry.name)}交互实验"><div class="stage"><div class="frame-wrap" id="frame-wrap"><iframe id="live-frame" title="${esc(entry.name)}交互体验" src="${urlFor(entry)}" allow="fullscreen"></iframe></div><div class="stage-caption"><span><span class="live-dot"></span>${esc(entry.hint)}</span><button type="button" id="fullscreen">${icons.expand}全屏</button></div></div><aside class="controls" aria-label="特效参数"><div class="panel-label">调整参数<button class="reset" type="button" id="reset">重置 ↺</button></div>${entry.controls.map(c => `<label class="parameter"><span class="parameter-top"><span>${esc(c.label)}</span><output id="value-${c.key}" for="control-${c.key}">${controlValue(c)}</output></span><input type="range" id="control-${c.key}" data-control="${esc(c.key)}" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}"></label>`).join('')}${actions}<p class="description">${esc(entry.description)}</p><div class="tags">${entry.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div></aside></section>
      <section class="source" aria-label="特效源码"><div class="source-toolbar"><div class="file-tabs" role="tablist" aria-label="源码文件">${files.map((f, i) => `<button type="button" class="file-tab" id="tab-${i}" role="tab" data-file="${f}" aria-selected="${i === 0}" aria-controls="source-panel" tabindex="${i === 0 ? 0 : -1}">${f}</button>`).join('')}</div><button type="button" class="copy" id="copy-source">${icons.copy}复制</button></div><div id="source-panel" role="tabpanel" aria-labelledby="tab-0" tabindex="0"><pre class="code"><code id="source-code">正在读取源码…</code></pre></div><div class="source-foot"><span>原生网页 · 可独立运行 · 无运行时依赖</span><a id="source-github" href="${repo}/blob/main/effects/${entry.id}/index.html" target="_blank" rel="noopener noreferrer">在 GitHub 查看 ↗</a></div></section>
      <div class="reference">${entry.reference ? `<span>参考资料已记录。${entry.creator ? `原作者 / ${esc(entry.creator)}` : '原作者尚未确认。'}实现方式与素材来源见项目说明。</span><a href="${esc(entry.reference)}" target="_blank" rel="noopener noreferrer">查看参考来源 ↗</a>` : `<span>这个词条暂未记录外部参考链接。实现方式与素材来源见项目说明。</span><a href="${repo}/blob/main/effects/${entry.id}/README.md" target="_blank" rel="noopener noreferrer">实现说明 ↗</a>`}</div>`;
    const iframe = document.querySelector('#live-frame');
    const api = () => apiFor(iframe);
    let activeFile = files[0], source = '', readSequence = 0;
    let loaded = false;
    const options = Object.fromEntries(entry.controls.map(c => [c.key, c.value]));
    const replay = document.querySelector('#replay');
    replay?.addEventListener('click', () => api()?.replay?.());
    function applyOptions() { api()?.setOptions(options); }
    iframe.addEventListener('load', () => {
      loaded = true;
      applyOptions();
      if (replay) replay.disabled = !api()?.replay;
    });
    const play = document.querySelector('#play');
    play.addEventListener('click', () => {
      const instance = api();
      if (!instance) { toast(loaded ? '特效正在初始化，请稍后重试。' : '特效正在加载，请稍后重试。'); return; }
      if (instance.toggle) instance.toggle(); else instance.play?.();
    });
    document.querySelector('[data-save]').addEventListener('click', e => toggleSave(e.currentTarget.dataset.save));
    entry.controls.forEach(control => {
      document.querySelector(`#control-${control.key}`).addEventListener('input', e => {
        options[control.key] = Number(e.target.value);
        document.querySelector(`#value-${control.key}`).textContent = controlValue(control, options[control.key]);
        applyOptions();
      });
    });
    document.querySelector('#reset').addEventListener('click', () => {
      entry.controls.forEach(c => {
        options[c.key] = c.value;
        document.querySelector(`#control-${c.key}`).value = c.value;
        document.querySelector(`#value-${c.key}`).textContent = controlValue(c);
      });
      applyOptions(); toast('参数已恢复默认值。');
    });
    const full = document.querySelector('#fullscreen');
    const frameWrap = document.querySelector('#frame-wrap');
    if (!frameWrap.requestFullscreen) { full.textContent = '独立体验 ↗'; }
    full.addEventListener('click', async () => {
      if (!frameWrap.requestFullscreen) { window.open(urlFor(entry), '_blank', 'noopener'); return; }
      try { if (document.fullscreenElement) await document.exitFullscreen(); else await frameWrap.requestFullscreen(); }
      catch { toast('浏览器暂未允许全屏，可以选择“独立打开”。'); }
    });
    function sourceFailure() {
      document.querySelector('#source-panel').innerHTML = `<div class="source-status">${location.protocol === 'file:' ? '直接打开本地文件时，浏览器可能限制读取其他文件。特效仍可正常交互。' : '源码暂时读取失败。'}<br>可以在 <a href="${repo}/blob/main/effects/${entry.id}/${activeFile}" target="_blank" rel="noopener noreferrer">GitHub 查看 ${activeFile}</a>，或通过本地静态服务器打开项目。</div>`;
      document.querySelector('#copy-source').disabled = true;
    }
    async function loadSource(file) {
      activeFile = file; const sequence = ++readSequence;
      document.querySelectorAll('[data-file]').forEach((tab, i) => {
        const selected = tab.dataset.file === file;
        tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1;
        if (selected) document.querySelector('#source-panel').setAttribute('aria-labelledby', `tab-${i}`);
      });
      document.querySelector('#source-github').href = `${repo}/blob/main/effects/${entry.id}/${file}`;
      document.querySelector('#copy-source').disabled = true;
      const url = urlFor(entry, file);
      try {
        if (!sourceCache.has(url)) {
          const response = await fetch(url);
          if (!response.ok) throw Error('Source unavailable');
          sourceCache.set(url, await response.text());
        }
        if (thisRoute !== routeId || sequence !== readSequence) return;
        source = sourceCache.get(url);
        const panel = document.querySelector('#source-panel');
        panel.innerHTML = '<pre class="code"><code id="source-code"></code></pre>';
        document.querySelector('#source-code').textContent = source;
        document.querySelector('#copy-source').disabled = false;
      } catch { if (thisRoute === routeId && sequence === readSequence) sourceFailure(); }
    }
    document.querySelectorAll('[data-file]').forEach(tab => {
      tab.addEventListener('click', () => loadSource(tab.dataset.file));
      tab.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const i = files.indexOf(tab.dataset.file);
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? files.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + files.length) % files.length;
        document.querySelector(`[data-file="${files[next]}"]`).focus(); loadSource(files[next]);
      });
    });
    document.querySelector('#copy-source').addEventListener('click', async () => {
      try {
        if (!navigator.clipboard?.writeText) throw Error('Clipboard unavailable');
        await navigator.clipboard.writeText(source);
        if (thisRoute === routeId) toast(`${activeFile} 已复制。`);
      } catch {
        const range = document.createRange(); range.selectNodeContents(document.querySelector('#source-code'));
        const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range);
        toast('源码已选中，请按 Ctrl+C 或 ⌘C 复制。');
      }
    });
    loadSource(activeFile);
    cleanups.push(() => { iframe.src = 'about:blank'; });
  }
  function render() {
    routeId++; cleanups.forEach(fn => fn()); cleanups = []; removePreviews();
    const route = getRoute();
    const entry = route.startsWith('effect/') ? entries.find(e => e.id === route.slice(7)) : null;
    document.querySelectorAll('[data-nav]').forEach(link => {
      const active = link.dataset.nav === (route === 'favorites' ? 'favorites' : route === 'about' ? 'about' : 'library');
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    document.title = `${entry ? entry.name + ' · ' : ''}Motionary · 动效词典`;
    if (entry) renderDetail(entry);
    else if (route === 'about') renderAbout();
    else renderLibrary(route === 'favorites');
    window.scrollTo(0, 0);
  }
  document.querySelector('.nav-count').textContent = String(entries.length).padStart(2, '0');
  document.querySelector('.skip').addEventListener('click', e => {
    e.preventDefault(); main.focus(); main.scrollIntoView();
  });
  window.addEventListener('hashchange', render);
  document.addEventListener('visibilitychange', () => { if (document.hidden) removePreviews(); });
  reduced.addEventListener('change', removePreviews);
  window.addEventListener('keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
    const search = document.querySelector('.search input');
    if (search) { e.preventDefault(); search.focus(); }
  });
  render();
})();
