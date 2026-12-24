// First visit to the handbook: offers the yearly recap until it has been opened once. "Позже" hides it for this visit only.
(() => {
  const KEY = 'moggers-year-2026', read = (s) => { try { return s.getItem(KEY); } catch { return null; } };
  if (read(localStorage) || read(sessionStorage) || location.hash.length > 1) return;   // a direct link to a card is not interrupted
  const css = document.createElement('style');
  css.textContent = `
    dialog.year { width: min(620px, calc(100vw - 32px)); padding: 0; border: 0; background: #0b0c0e; color: #f5f3ee; overflow: hidden; box-shadow: 0 30px 90px #000c; }
    dialog.year::backdrop { background: #07080ad9; }
    dialog.year[open] { animation: year-drop .55s cubic-bezier(.2, 1.3, .4, 1); }
    @keyframes year-drop { from { transform: translateY(-70px); opacity: 0; } }
    dialog.year .shaft { height: 210px; position: relative; overflow: hidden; image-rendering: pixelated; }
    dialog.year .shaft i { position: absolute; inset: 0 0 auto; height: 1050px; animation: year-fall 9s linear infinite; background-size: 70px 70px; }
    @keyframes year-fall { to { transform: translateY(-840px); } }
    dialog.year .shaft::after { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 40%, #0b0c0e66, #0b0c0ef2 92%), linear-gradient(transparent 55%, #0b0c0e); }
    dialog.year .shaft b { position: absolute; z-index: 1; inset: 0; display: grid; place-items: center; font: 400 clamp(60px, 15vw, 116px)/1 "Tiny5", "Pixelify Sans", monospace; color: #ffd24a; text-shadow: 0 6px 0 #0009; }
    dialog.year .say { padding: 4px 30px 30px; text-align: center; } dialog.year h2 { font: 400 32px/1.1 "Tiny5", "Pixelify Sans", monospace; margin: 0; } dialog.year p { margin: 10px auto 22px; color: #d3d0c8; max-width: 40ch; }
    dialog.year .acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
    dialog.year .acts > * { font: 21px/1 "Tiny5", "Pixelify Sans", monospace; padding: 14px 20px 15px; border: 0; cursor: pointer; text-decoration: none; background: #e8b04a; color: #15110a; box-shadow: inset -4px -4px 0 #0003, inset 4px 4px 0 #fff5; }
    dialog.year .acts button { background: #2a2d33; color: #f5f3ee; box-shadow: inset -4px -4px 0 #0005, inset 4px 4px 0 #ffffff24; }
    @media (prefers-reduced-motion: reduce) { dialog.year[open], dialog.year .shaft i { animation: none; } }`;
  const d = document.createElement('dialog'); d.className = 'year'; d.setAttribute('aria-labelledby', 'year-title');
  const T = ['grass_block_side', 'dirt', 'stone', 'stone', 'diamond_ore', 'deepslate', 'deepslate_gold_ore', 'netherrack', 'nether_quartz_ore', 'netherrack', 'sculk', 'end_stone', 'grass_block_side', 'dirt', 'stone'];
  d.innerHTML = `<div class="shaft"><i style="background-image:${T.map((t) => `url(year/tex/${t}.png)`)};background-repeat:repeat-x;background-position:${T.map((_, i) => `0 ${i * 70}px`)}"></i><b>2026</b></div>
    <div class="say"><h2 id="year-title">Итоги года готовы</h2><p>Что натворил весь сервер и что натворил ты. Займёт пару минут, лучше со звуком.</p><div class="acts"><a href="year/">Посмотреть итоги</a><button type="button">Позже</button></div></div>`;
  const later = () => { try { sessionStorage.setItem(KEY, 'later'); } catch { /* private mode */ } };
  d.querySelector('button').onclick = () => d.close(); d.addEventListener('close', () => { later(); d.remove(); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  document.head.append(css); document.body.append(d); d.showModal();
})();
