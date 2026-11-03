/**
 * 少数内嵌浏览器无法导航到 blob 文档，Sveltia 的预览 iframe 会停在 about:blank。
 * 仅对停滞的同源临时 iframe 使用等价 srcdoc；正常浏览器的已加载 iframe 不受影响。
 * 不读取或代理远程内容，也不修改第三方 CMS bundle。
 */
export function enablePreviewCompatibility() {
  const pending = new WeakSet();
  const inspect = () => {
    for (const frame of document.querySelectorAll('iframe')) {
      if (pending.has(frame) || !frame.src.startsWith(`blob:${location.origin}/`)) continue;
      pending.add(frame);
      const source = frame.src;
      setTimeout(async () => {
        try {
          if (
            !frame.isConnected ||
            frame.src !== source ||
            frame.contentDocument?.URL !== 'about:blank'
          )
            return;
          const response = await fetch(source);
          if (!response.ok) return;
          frame.srcdoc = await response.text();
        } catch {
          /* 已被 CMS 释放的临时 URL 无需处理。 */
        }
      }, 1200);
    }
  };
  new MutationObserver(inspect).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src'],
  });
}
