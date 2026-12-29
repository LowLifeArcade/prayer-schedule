<script lang="ts">
import { defineComponent, h, type VNode } from 'vue';
import { hasPrayerMarkup, parsePrayer, type Run } from '~~/shared/prayer/markdown';

function renderRun(run: Run): VNode | string {
    return run.marks.reduceRight<VNode | string>(function wrap(child, mark) {
        if (mark === 'strong' || mark === 'em') {
            return h(mark, [child]);
        }

        return h(
            'span',
            {
                class: 'size-' + mark,
            },
            [child],
        );
    }, run.text);
}

export default defineComponent({
    props: {
        body: {
            type: String,
            required: true,
        },
        markdown: Boolean,
    },
    setup(props) {
        return function render() {
            if (!props.markdown || !hasPrayerMarkup(props.body)) {
                return h('p', props.body);
            }

            const children: VNode[] = [];
            let list: VNode[] = [];
            for (const { tag, runs } of parsePrayer(props.body)) {
                const attributes = tag.startsWith('h')
                    ? {
                          'aria-level': Number(tag[1]) + 1,
                      }
                    : null;
                const node = h(tag, attributes, runs.map(renderRun));
                if (tag === 'li') {
                    if (!list.length) {
                        children.push(h('ul', list));
                    }

                    list.push(node);
                } else {
                    list = [];
                    children.push(node);
                }
            }

            return h(
                'div',
                {
                    class: 'formatted-prayer',
                },
                children,
            );
        };
    },
});
</script>
<style>
.formatted-prayer {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    & :is(p, h1, h2, h3, ul, li) {
        margin: 0;
        line-height: inherit;
        color: inherit;
        font-size: inherit;
    }
    & p:empty {
        min-height: 1lh;
    }
    & li {
        list-style: disc;
    }
    & ul {
        list-style: disc;
        padding-inline-start: 1.4em;
    }
    & h1,
    .size-xl {
        font-size: 1.45em;
    }
    & h2,
    .size-large {
        font-size: 1.2em;
    }
    & h3 {
        font-size: 1.08em;
    }
    & :is(h1, h2, h3, strong) {
        font-weight: 700;
    }
    & em {
        font-style: italic;
    }
    & .size-small {
        font-size: 0.85em;
    }
}
</style>
