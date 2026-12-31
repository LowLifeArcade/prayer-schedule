type Mark = 'strong' | 'em' | 'small' | 'large' | 'xl';

export interface Run {
    text: string;
    marks: Mark[];
}

function isSize(mark: Mark) {
    return mark === 'small' || mark === 'large' || mark === 'xl';
}

// Match delimiters before applying styles so incomplete input remains literal.
function inline(source: string): Run[] {
    if (!source) {
        return [];
    }

    if (!source.includes('*') && !source.includes('[') && !source.includes('\\')) {
        return [
            {
                text: source,
                marks: [],
            },
        ];
    }

    const tokens = source.split(/(\\[\\*#\[{-]|\*{1,3}|\[\/?(?:small|large|xl)\])/g);
    const stack: number[] = [];
    const pairs = new Map<number, number>();
    // A triple delimiter can open two styles or close them in reverse order.
    // Track the next star run in one pass to avoid repeatedly scanning long lines.
    const nextStars = new Map<number, string>();
    let next = '';
    for (let i = tokens.length - 2; i > 0; i -= 2) {
        if (tokens[i]!.startsWith('*')) {
            nextStars.set(i, next);
            next = tokens[i]!;
        }
    }

    const parts: string[] = [];
    for (const [index, token] of tokens.entries()) {
        if (!token) {
            continue;
        }

        const top = stack.at(-1);
        const active = top === undefined ? '' : parts[top];
        let delimiters = [token];
        if (token === '***') {
            const closesSingle = active === '*' || (!active?.startsWith('*') && nextStars.get(index) === '**');
            delimiters = closesSingle ? ['*', '**'] : ['**', '*'];
        }

        for (const part of delimiters) {
            const i = parts.push(part) - 1;
            if (index % 2 === 0 || part.startsWith('\\')) {
                continue;
            }

            const opener = stack.at(-1);
            const stars = part.startsWith('*');
            const canClose = stars ? !/\s$/.test(tokens[index - 1] || '') : part.startsWith('[/');
            if (opener !== undefined && parts[opener] === part.replace('/', '') && canClose && i > opener + 1) {
                pairs.set(opener, i);
                pairs.set(i, opener);
                stack.pop();
            } else if (stack.length < 8 && !part.startsWith('[/') && (!stars || !/^\s/.test(tokens[index + 1] || ''))) {
                stack.push(i);
            }
        }
    }

    const runs: Run[] = [];
    const marks: Mark[] = [];
    for (const [i, text] of parts.entries()) {
        if (!text) {
            continue;
        }

        const other = pairs.get(i);
        if (other === undefined) {
            runs.push({
                text: text.startsWith('\\') && /^\\[\\*#\[{-]$/.test(text) ? text.slice(1) : text,
                marks: marks.filter(
                    (mark, index) => mark === 'strong' || mark === 'em' || index === marks.findLastIndex(isSize),
                ),
            });
            continue;
        }

        if (other < i) {
            marks.pop();
        } else if (text === '**') {
            marks.push('strong');
        } else if (text === '*') {
            marks.push('em');
        } else {
            marks.push(text.slice(1, -1) as Mark);
        }
    }

    return runs;
}

export function parsePrayer(source: string) {
    return source.split(/\r\n?|\n/).map(function parseLine(line) {
        const prefix = /^(#{1,3}|[-*])\s+/.exec(line);
        const marker = prefix?.[1] || '';
        let tag = 'p';
        if (marker.startsWith('#')) {
            tag = 'h' + marker.length;
        } else if (marker) {
            tag = 'li';
        }

        return {
            tag,
            runs: inline(line.slice(prefix?.[0].length || 0)),
        };
    });
}

export function hasPrayerMarkup(body: string) {
    return /[*\[\\]|^(?:#{1,3}|-)\s/m.test(body);
}

export function readableBody(value: { body: string; markdown?: boolean }) {
    if (!value.markdown || !hasPrayerMarkup(value.body)) {
        return value.body;
    }

    return parsePrayer(value.body)
        .map((line) => line.runs.map((run) => run.text).join(''))
        .join('\n');
}

export function escapePrayerText(text: string) {
    return text.replace(/[\\*\[]|^[#-]|\{(?=\{(?:dynamic|image):)/gm, '\\$&');
}

export function editableSection(section: { title: string; body: string; markdown?: boolean }, nested = false) {
    const title = section.title.trim();
    if (!title) {
        return {
            title: '',
            body: section.body,
            markdown: Boolean(section.markdown),
        };
    }

    const body = section.markdown ? section.body : escapePrayerText(section.body);
    const firstLine = body.trimStart().split(/\r?\n/, 1)[0] || '';
    const alreadyPresent = /^#{1,3}\s/.test(firstLine) && readableBody({
        body: firstLine,
        markdown: true,
    }).trim() === title;
    const heading = `${nested ? '###' : '##'} ${escapePrayerText(title)}`;
    return {
        title: '',
        body: alreadyPresent ? body : [heading, body].filter(Boolean).join('\n'),
        markdown: true,
    };
}
