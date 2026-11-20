(() => {
  'use strict';

  const postHosts = new Set(['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com']);

  function postUrl(anchor) {
    try {
      const url = new URL(anchor.getAttribute('href'));
      if (url.protocol === 'https:' && postHosts.has(url.hostname) && !url.username && !url.password &&
          /^\/(?:[a-z0-9_]+|i\/web)\/status\/\d+\/?$/i.test(url.pathname)) {
        return url.href;
      }
    } catch {
      // An invalid URL cannot be used as the post link.
    }
    return null;
  }

  function copyQuoteText(node, output, lastLink, href) {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        output.append(child.data);
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE || child.matches('script, style, iframe, template, noscript')) continue;
      let element;
      if (child === lastLink) {
        element = document.createElement('a');
        element.href = href;
      } else if (child.matches('p, br')) {
        element = document.createElement(child.localName);
        if (child.matches('p')) {
          for (const name of ['lang', 'dir']) {
            if (child.hasAttribute(name)) element.setAttribute(name, child.getAttribute(name));
          }
        }
      } else if (child.matches('a') && /^https:\/\/t\.co\/[a-z0-9]+\/?$/i.test(child.getAttribute('href') || '')) {
        element = document.createElement('a');
        element.href = child.getAttribute('href');
      }
      if (element?.matches('a')) element.rel = 'nofollow';
      copyQuoteText(child, element || output, lastLink, href);
      if (element) output.append(element);
    }
  }

  function convertEmbeds(input) {
    const template = document.createElement('template');
    template.innerHTML = input;
    const quotes = template.content.querySelectorAll('blockquote.twitter-video, blockquote.twitter-tweet[data-media-max-width]');
    if (!quotes.length) throw new Error('找不到 X 影片嵌入語法。請貼上從 X 複製的完整 HTML。');

    const result = [...quotes].map((quote, index) => {
      const lastLink = [...quote.querySelectorAll('a[href]')].at(-1);
      const href = lastLink && postUrl(lastLink);
      if (!href) throw new Error(`第 ${index + 1} 段的最後一個連結需要是 X 貼文網址。`);

      const output = document.createElement('blockquote');
      output.className = 'twitter-tweet';
      output.dataset.mediaMaxWidth = '100%';
      copyQuoteText(quote, output, lastLink, href);
      return output.outerHTML;
    });

    const widgets = document.createElement('script');
    widgets.async = true;
    widgets.src = 'https://platform.x.com/widgets.js';
    widgets.charset = 'utf-8';
    return { html: [...result, widgets.outerHTML].join('\n'), count: result.length };
  }

  const form = document.querySelector('#xEmbedForm');
  const source = document.querySelector('#xEmbedInput');
  const result = document.querySelector('#xEmbedOutput');
  const copy = document.querySelector('#xEmbedCopy');
  const status = document.querySelector('#xEmbedStatus');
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
  });
  copy.addEventListener('click', async () => {
    const html = result.value;
    try {
      await navigator.clipboard.writeText(html);
      status.textContent = '已複製。';
    } catch {
      if (result.value !== html) return;
      result.select();
      status.textContent = document.execCommand('copy') ? '已複製。' : '已選取輸出，可按 Ctrl+C 複製。';
    }
  });
})();
