// Turns a paragraph that holds nothing but one markdown image into a
// <figure>. The markdown title (`![alt](src "caption")`) becomes the
// numbered caption; the alt stays on the image for screen readers.
// An image whose alt starts with 题图 is the cover: no number, no caption.
// Images with width/height are inline icons and are left alone.
// The last top-level paragraph gets the end mark.

const isBlank = (n) => n.type === 'text' && !n.value.trim();

export default function rehypeFigures() {
  return (tree) => {
    let n = 0;
    walk(tree, (node, index, parent) => {
      if (node.tagName !== 'p') return false;
      const kids = node.children.filter((c) => !isBlank(c));
      if (kids.length !== 1) return false;
      const img = kids[0];
      if (img.type !== 'element' || img.tagName !== 'img') return false;
      const p = img.properties ?? {};
      if (p.width || p.height) return false;

      const alt = String(p.alt ?? '');
      const title = p.title ? String(p.title) : '';
      delete p.title;
      const cover = alt.startsWith('题图');
      const link = {
        type: 'element', tagName: 'a',
        properties: { href: p.src, className: ['fig-link'] },
        children: [img],
      };
      const children = [link];
      if (title && !cover) {
        n += 1;
        children.push({
          type: 'element', tagName: 'figcaption', properties: {},
          children: [
            { type: 'element', tagName: 'span', properties: { className: ['fig-no'] }, children: [{ type: 'text', value: `图 ${n}` }] },
            { type: 'text', value: ` ${title}` },
          ],
        });
      }
      parent.children[index] = {
        type: 'element', tagName: 'figure',
        properties: { className: cover ? ['fig', 'fig-cover'] : ['fig'] },
        children,
      };
      return true;
    });

    const last = [...tree.children].reverse().find((c) => c.type === 'element');
    if (last && last.tagName === 'p') {
      last.children.push({
        type: 'element', tagName: 'span',
        properties: { className: ['end-mark'], ariaHidden: 'true' },
        children: [{ type: 'text', value: '∎' }],
      });
    }
  };
}

// Depth-first over element nodes in document order. The visitor returns true
// when it replaced the node, so its old children are not descended into.
function walk(node, visitor) {
  const kids = node.children ?? [];
  for (let i = 0; i < kids.length; i += 1) {
    const child = kids[i];
    if (child.type !== 'element') continue;
    if (!visitor(child, i, node)) walk(child, visitor);
  }
}
