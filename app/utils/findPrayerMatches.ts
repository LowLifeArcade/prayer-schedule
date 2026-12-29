const lineSelector = 'p,h1,h2,h3,h4,li,blockquote';

export function findPrayerMatches(root: Element, query: string) {
    const groups = new Map<Element, Text[]>();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (
            !parent ||
            parent.closest('button,a,input,textarea,select,nav,.prayer-byline,.prayer-completion,.actions,.annotation-tools,.annotation-notes,.annotation-tip')
        ) {
            continue;
        }

        const element = parent.closest('.formatted-prayer') || parent.closest(lineSelector) || parent;
        const nodes = groups.get(element) ?? [];
        nodes.push(node as Text);
        groups.set(element, nodes);
    }

    const matches: { range: Range; element: Element }[] = [];
    if (!query.trim()) {
        return matches;
    }

    const pattern = new RegExp(
        query
            .trim()
            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            .replace(/\s+/g, '\\s+'),
        'giu',
    );
    for (const [element, nodes] of groups) {
        // Block boundaries occupy one virtual space. Inline styles occupy none.
        const offsets: number[] = [];
        let text = '';
        let previous: Element | null = null;
        for (const node of nodes) {
            const line = node.parentElement?.closest(lineSelector) || element;
            if (previous && line !== previous) {
                text += ' ';
            }

            offsets.push(text.length);
            text += node.data;
            previous = line;
        }

        let index = 0;
        function locate(position: number) {
            while (index + 1 < nodes.length && position >= offsets[index + 1]!) {
                index++;
            }

            return nodes[index]!;
        }

        for (const match of text.matchAll(pattern)) {
            const range = document.createRange();
            const start = locate(match.index);
            range.setStart(start, match.index - offsets[index]!);
            const last = match.index + match[0].length - 1;
            const end = locate(last);
            range.setEnd(end, last - offsets[index]! + 1);
            matches.push({
                range,
                element: start.parentElement?.closest(lineSelector) || element,
            });
        }
    }

    return matches;
}
