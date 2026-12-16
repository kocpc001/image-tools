(() => {
  'use strict';

  const postHosts = new Set(['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com']);

  function postId(href) {
    try {
      const url = new URL(href);
      if (url.origin === 'https://platform.twitter.com' && url.pathname === '/embed/Tweet.html') {
        const id = url.searchParams.get('id');
        return /^\d+$/.test(id) ? id : null;
      }
      if (url.protocol === 'https:' && postHosts.has(url.hostname) && !url.username && !url.password) {
        const legacy = url.pathname.match(/^\/i\/videos\/tweet\/(\d+)\/?$/);
        if (legacy) return legacy[1];
        return url.pathname.match(/^\/(?:[a-z0-9_]+|i\/web)\/status\/(\d+)(?:\/video\/\d+)?\/?$/i)?.[1];
      }
    } catch {
      // Invalid links are reported with the segment number below.
    }
    return null;
  }

  function convertEmbeds(input) {
    const template = document.createElement('template');
    template.innerHTML = input;
    const quotes = template.content.querySelectorAll('blockquote.twitter-video, blockquote.twitter-tweet, iframe[src]');
    const links = quotes.length
      ? [...quotes].map(quote => quote.matches('iframe') ? quote.getAttribute('src') : [...quote.querySelectorAll('a[href]')].at(-1)?.getAttribute('href'))
      : input.trim().split(/\s+/);
    const result = links.map((link, index) => {
      const id = postId(link);
      if (!id) throw new Error(`第 ${index + 1} 段找不到有效的 X 貼文網址。請貼上完整嵌入 HTML 或貼文網址。`);
      const path = new URL(link).pathname;
      const user = path.match(/^\/([a-z0-9_]+)\/status\//i)?.[1] || 'i';
      return `<blockquote class="twitter-tweet" data-media-max-width="100%"><a rel="nofollow" href="https://x.com/${user}/status/${id}">在 X 觀看影片</a></blockquote>`;
    });
    return { html: result.join('\n') + '\n<script async src="https://platform.x.com/widgets.js" charset="utf-8"></script>', count: result.length };
  }

  const form = document.querySelector('#xEmbedForm');
  const source = document.querySelector('#xEmbedInput');
  const result = document.querySelector('#xEmbedOutput');
  const copy = document.querySelector('#xEmbedCopy');
  const status = document.querySelector('#xEmbedStatus');
  form.previousElementSibling.textContent = '貼上 X 影片貼文網址、原始嵌入 HTML 或舊版影片 iframe，即可產生自動調整高度的純影片嵌入碼。多個網址請分行貼上。';
  source.labels[0].firstChild.textContent = 'X 貼文網址或嵌入 HTML';
  source.placeholder = '貼上 X 影片嵌入 HTML 或貼文網址';
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.textContent = '清除';
  copy.after(clear);
  clear.addEventListener('click', () => {
    source.value = '';
    source.dispatchEvent(new Event('input'));
    source.focus();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const converted = convertEmbeds(source.value);
      result.value = converted.html;
      copy.disabled = false;
      status.textContent = `已轉換 ${converted.count} 段嵌入語法。`;
    } catch (error) {
      result.value = '';
      copy.disabled = true;
      status.textContent = error.message;
    }
  });
  source.addEventListener('input', () => {
    result.value = '';
    copy.disabled = true;
    status.textContent = '';
    if (source.value.trim()) form.requestSubmit();
  });
  copy.addEventListener('click', async () => {
    const html = result.value;
    try {
      await navigator.clipboard.writeText(html);
      if (result.value === html) status.textContent = '已複製。';
    } catch {
      if (result.value !== html) return;
      result.select();
      status.textContent = document.execCommand('copy') ? '已複製。' : '已選取輸出，可按 Ctrl+C 複製。';
    }
  });
})();
