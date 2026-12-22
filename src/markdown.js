'use strict';

// Small Markdown renderer for release notes: headings, (nested) lists, tables, bold, italics and code.
// The text is escaped first and links become plain text, so notes can never add markup of their own.

function renderMarkdown(markdown) {
    const escape = (t) => t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const inline = (t) => t.split(/(`[^`]+`)/).map(part => (part.length > 2 && part.startsWith('`') && part.endsWith('`')
        ? `<code>${escape(part.slice(1, -1))}</code>`
        : escape(part.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'))
            .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
            .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>'))).join('');
    // Join wrapped lines first: a line that starts nothing new belongs to the one before it.
    const blocks = [];
    for (const raw of String(markdown || '').replace(/<!--[\s\S]*?-->/g, '').replace(/\r/g, '').split('\n')) {
        const text = raw.trim();
        const list = raw.match(/^(\s*)(?:[-*]|\d+\.)\s+(.*)$/);
        const heading = text.match(/^(#{1,6})\s+(.*)$/);
        const last = blocks[blocks.length - 1];
        if (!text) blocks.push({ type: 'gap' });
        else if (heading) blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] });
        else if (list) blocks.push({ type: 'item', depth: Math.floor(list[1].length / 2), text: list[2] });
        else if (text.startsWith('|')) blocks.push({ type: 'row', cells: text.replace(/^\||\|$/g, '').split('|').map(c => c.trim()) });
        else if (last && (last.type === 'item' || last.type === 'text')) last.text += ` ${text}`;
        else blocks.push({ type: 'text', text });
    }
    let html = '';
    let depth = -1;
    let table = false;
    for (const b of blocks) {
        if (b.type !== 'item' && b.type !== 'gap') while (depth >= 0) { html += '</ul>'; depth--; }
        if (b.type !== 'row' && table) { html += '</table>'; table = false; }
        if (b.type === 'heading') html += b.level <= 3 ? `<h4>${inline(b.text)}</h4>` : `<h5>${inline(b.text)}</h5>`;
        else if (b.type === 'text') html += `<p>${inline(b.text)}</p>`;
        else if (b.type === 'item') {
            const target = Math.min(b.depth, depth + 1);
            while (depth < target) { html += '<ul>'; depth++; }
            while (depth > target) { html += '</ul>'; depth--; }
            html += `<li>${inline(b.text)}</li>`;
        } else if (b.type === 'row' && !b.cells.every(c => /^:?-+:?$/.test(c))) {
            const tag = table ? 'td' : 'th';
            if (!table) { html += '<table>'; table = true; }
            html += `<tr>${b.cells.map(c => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`;
        }
    }
    while (depth-- >= 0) html += '</ul>';
    return html + (table ? '</table>' : '');
}

if (typeof module !== 'undefined') module.exports = { renderMarkdown };
