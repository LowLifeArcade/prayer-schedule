<script setup lang="ts">
import type { SelectedPrayerContentBlock } from '~~/shared/prayer';
import {
    makeAnchor,
    orderReferences,
    type Annotation,
    type Anchor,
    type Reference,
} from '~~/shared/prayer/annotations';
import { hasPrayerMarkup, parsePrayer } from '~~/shared/prayer/markdown';

const props = defineProps<{
    prayerId: string;
    day: number;
    blocks?: SelectedPrayerContentBlock[];
    body?: string;
    dayBody?: string | null;
}>();
const { loggedIn } = useUserSession();
const url = `/api/prayer/${encodeURIComponent(props.prayerId)}/annotations?day=${props.day}`;
const notes = ref<Annotation[]>([]);
const sharingDialog = ref<HTMLDialogElement>();
const sharing = ref<Annotation>();
const published = ref<Annotation[]>([]);
const ready = ref(false);
const editing = ref(false);
const showPublic = useCookie<boolean>('show-public-annotations', {
    default: () => false,
    maxAge: 31536000,
});
const publicMessage = ref('');
const open = ref(false);
const cursor = ref<Anchor>();
const caret = ref('');
const hint = computed(() => {
    if (cursor.value) {
        return cursor.value.before
            ? 'After “' + cursor.value.before.slice(-18) + '” · Press +'
            : 'At the start · Press +';
    }

    return active.value ? 'Footnote ' + active.value.number : 'Tap or select text, then press +.';
});
const active = ref<Reference>();
const linking = ref<Annotation>();
const removal = ref<Annotation>();
const removingLink = ref<Reference>();
const dialog = ref<HTMLDialogElement>();
const status = ref('');
const failed = ref(false);
const tooltip = ref<Reference>();
const placement = ref('');
let hideTimer: ReturnType<typeof setTimeout>;
const passages = computed(() => {
    const texts = new Map<string, string>();
    if (!props.blocks?.length) {
        texts.set('body', props.body || '');
        texts.set('day', props.dayBody || '');
        return texts;
    }

    for (const block of props.blocks) {
        if (!block.body) {
            continue;
        }

        const text =
            block.markdown && hasPrayerMarkup(block.body)
                ? parsePrayer(block.body)
                      .flatMap((line) => line.runs.map((run) => run.text))
                      .join('')
                : block.body;
        texts.set(block.id, text);
    }

    return texts;
});
const references = computed(() => orderReferences([...notes.value, ...published.value], passages.value));
const markers = computed(() => {
    const map = new Map<string, Reference[]>();
    for (const item of references.value) {
        const list = map.get(item.block) ?? [];
        list.push(item);
        map.set(item.block, list);
    }

    return map;
});
const linked = computed(() => {
    const groups = new Map<Annotation, Reference[]>();
    for (const item of references.value) {
        const list = groups.get(item.note) ?? [];
        list.push(item);
        groups.set(item.note, list);
    }

    return groups;
});
const orphans = computed(() => notes.value.filter((note) => !linked.value.has(note)));
const sections = computed(() => [Array.from(linked.value.keys()), orphans.value]);

let revision = 0;
let dirty = false;
let saving = false;
let timer: ReturnType<typeof setTimeout>;
async function load() {
    if (!loggedIn.value) {
        return;
    }

    try {
        const result = await $fetch<{ notes: Annotation[]; revision: number }>(url);
        notes.value = result.notes;
        revision = result.revision;
        ready.value = true;
        status.value = '';
    } catch {
        status.value = 'Could not load annotations.';
    }
}

async function loadPublic() {
    published.value = [];
    publicMessage.value = '';
    active.value = undefined;
    tooltip.value = undefined;
    if (!showPublic.value) {
        return;
    }

    try {
        const result = await $fetch<{ notes: Annotation[]; truncated: boolean }>(url + '&public=1');
        if (showPublic.value) {
            published.value = result.notes;
            publicMessage.value = result.truncated ? 'Showing the first 200 public notes.' : '';
        }
    } catch {
        if (showPublic.value) {
            publicMessage.value = 'Could not load public notes. Toggle off and on to retry.';
        }
    }
}

function changed(delay = 0) {
    dirty = true;
    status.value = 'Saving…';
    clearTimeout(timer);
    timer = setTimeout(save, delay);
}

async function save() {
    if (!dirty || saving) {
        return;
    }

    saving = true;
    dirty = false;
    failed.value = false;
    try {
        const body = JSON.stringify({
            notes: notes.value,
            revision,
        });
        const result = await $fetch<{ revision: number }>(url, {
            method: 'PUT',
            body,
            keepalive: new Blob([body]).size < 60000,
        });
        revision = result.revision;
        status.value = dirty ? 'Saving…' : 'Saved';
    } catch (error) {
        dirty = true;
        failed.value = true;
        status.value =
            (error as { status?: number }).status === 409
                ? 'Notes changed elsewhere. Copy unsaved edits before reloading.'
                : 'Changes not saved. Retry or shorten your notes.';
    } finally {
        saving = false;
    }

    if (dirty && !failed.value) {
        await save();
    }
}

function capture() {
    if (!editing.value) {
        return;
    }

    const selection = window.getSelection();
    if (!selection?.rangeCount) {
        return;
    }

    const range = selection.getRangeAt(0).cloneRange();
    const node = range.endContainer;
    const element = node instanceof Element ? node : node.parentElement;
    const passage = element?.closest<HTMLElement>('[data-passage]');
    const block = passage?.dataset.passage;
    if (!passage || !block || !passage.closest('[data-annotating]') || element?.closest('.footnote')) {
        return;
    }

    range.collapse(false);
    const rect = range.getBoundingClientRect();
    caret.value = `left:${rect.left + window.scrollX}px;top:${rect.top + window.scrollY}px;height:${rect.height}px`;
    range.setStart(passage, 0);
    const text = passages.value.get(block);
    if (text) {
        cursor.value = makeAnchor(block, text, range.toString().length);
        active.value = undefined;
    }
}

function markerEvent(event: Event) {
    const target = event.target;
    if (
        editing.value &&
        event instanceof MouseEvent &&
        event.type === 'click' &&
        target instanceof Element &&
        target.closest('[data-passage]') &&
        !target.closest('.footnote') &&
        window.getSelection()?.isCollapsed
    ) {
        // A tap on non-editable text doesn't always place a native caret.
        const position = document.caretPositionFromPoint?.(event.clientX, event.clientY);
        const range = position ? undefined : document.caretRangeFromPoint?.(event.clientX, event.clientY);
        if (position) {
            window.getSelection()?.collapse(position.offsetNode, position.offset);
        } else if (range) {
            window.getSelection()?.collapse(range.startContainer, range.startOffset);
        }

        capture();
    }

    if (!(target instanceof HTMLElement) || !target.matches('.footnote')) {
        if (event.type === 'click') {
            tooltip.value = undefined;
        }

        return;
    }

    const item = references.value[Number(target.dataset.reference) - 1];
    if (!item) {
        return;
    }

    const rect = target.getBoundingClientRect();
    cancelHide();
    const above = rect.top;
    const below = innerHeight - rect.bottom;
    const offset = below >= above ? `top:${rect.bottom + 6}px` : `bottom:${innerHeight - rect.top + 6}px`;
    placement.value = `--anchor:${rect.left}px;max-height:${Math.max(above, below) - 18}px;${offset}`;
    tooltip.value = item;
    if (event.type === 'click') {
        active.value = item;
        cursor.value = undefined;
    }
}

function cancelHide() {
    clearTimeout(hideTimer);
}

function scheduleHide() {
    cancelHide();
    hideTimer = setTimeout(hide, 250);
}

function hide() {
    cancelHide();
    tooltip.value = undefined;
}

function leave(event: Event) {
    if (event.target instanceof HTMLElement && event.target.matches('.footnote')) {
        scheduleHide();
    }
}

onMounted(() => {
    load();
    if (showPublic.value) {
        loadPublic();
    }

    document.addEventListener('selectionchange', capture);
    document.addEventListener('click', markerEvent);
    document.addEventListener('mouseover', markerEvent);
    document.addEventListener('focusin', markerEvent);
    document.addEventListener('mouseout', leave);
    document.addEventListener('focusout', leave);
    window.addEventListener('scroll', hide);
    window.addEventListener('pagehide', save);
});
onBeforeUnmount(() => {
    cancelHide();
    clearTimeout(timer);
    save();
    document.removeEventListener('selectionchange', capture);
    document.removeEventListener('click', markerEvent);
    document.removeEventListener('mouseover', markerEvent);
    document.removeEventListener('focusin', markerEvent);
    document.removeEventListener('mouseout', leave);
    document.removeEventListener('focusout', leave);
    window.removeEventListener('scroll', hide);
    window.removeEventListener('pagehide', save);
});

function toggle() {
    editing.value = !editing.value;
    linking.value = undefined;
    cursor.value = undefined;

    if (!editing.value) {
        save();
    }
}

function link(note: Annotation) {
    linking.value = note;
    cursor.value = undefined;
    active.value = undefined;
    document.querySelector('.prayer-card')?.scrollIntoView();
}

async function add(blank = false) {
    const note = linking.value ?? {
        id: crypto.randomUUID(),
        body: '',
        anchors: [],
        shared: false,
    };
    if (!blank && cursor.value) {
        if (linking.value && !linked.value.has(linking.value)) {
            note.anchors = [];
            note.shared = false;
        }

        note.anchors.push(cursor.value);
    }

    if (!linking.value) {
        notes.value.push(note);
    }

    open.value = true;
    linking.value = undefined;
    cursor.value = undefined;
    changed();
    await nextTick();
    const field = document.getElementById(note.id);
    field?.focus();
    field?.scrollIntoView({
        block: 'center',
    });
}

function discard(note: Annotation) {
    notes.value = notes.value.filter((entry) => entry !== note);
    active.value = undefined;
    linking.value = undefined;
    dialog.value?.close();
    changed();
}

function unlink(item: Reference) {
    item.note.anchors.splice(item.index, 1);
    active.value = undefined;
    dialog.value?.close();
    changed();
}

function remove(note: Annotation, item?: Reference) {
    removingLink.value = (linked.value.get(note)?.length ?? 0) > 1 ? item : undefined;
    if (!note.body.trim()) {
        if (removingLink.value) {
            unlink(removingLink.value);
        } else {
            discard(note);
        }

        return;
    }

    removal.value = note;
    dialog.value?.showModal();
}

async function openSharing(note: Annotation) {
    sharing.value = note;
    await nextTick();
    sharingDialog.value?.showModal();
}

function changeVisibility(note: Annotation) {
    if (!notes.value.includes(note) || !linked.value.has(note)) {
        return;
    }

    note.shared = !note.shared;
    sharingDialog.value?.close();
    changed();
}

function editNote(note: Annotation) {
    if (!linked.value.has(note)) {
        note.shared = false;
    }

    changed(600);
}

function detach(note: Annotation) {
    linking.value = undefined;
    note.anchors = [];
    note.shared = false;
    active.value = undefined;
    dialog.value?.close();
    changed();
}

function excerpt(note: Annotation) {
    const first = linked.value.get(note)?.[0];
    if (!first) {
        return '';
    }

    const text = passages.value.get(first.block) ?? '';
    const start = Math.max(0, first.offset - 38);
    const end = Math.min(text.length, Math.max(first.offset, 38));
    return (start ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}

function jump(item: Reference) {
    const marker = document.querySelector<HTMLElement>(`[data-reference="${item.number}"]`);
    marker?.scrollIntoView({
        block: 'center',
    });
    marker?.click();
    marker?.focus();
}
</script>
<template>
    <div
        v-if="loggedIn"
        class="annotation-tools"
        :class="{ expanded: editing }"
    >
        <div
            class="annotation-bar"
            role="group"
            aria-label="Annotation tools"
        >
            <template v-if="editing">
                <button
                    :disabled="
                        !cursor || !ready || (!linking && notes.length >= 200) || (linking?.anchors.length ?? 0) >= 30
                    "
                    aria-label="Add footnote"
                    @mousedown.prevent
                    @click="add()"
                >
                    +
                </button>
                <button
                    :disabled="!active || !notes.includes(active.note)"
                    aria-label="Remove footnote"
                    @click="active && remove(active.note, active)"
                >
                    −
                </button>
            </template>
            <button
                aria-label="Annotate prayer"
                :aria-pressed="editing"
                @click="toggle"
            >
                <AnnotationPen />
            </button>
        </div>
        <small
            v-if="editing"
            class="annotation-hint"
            >{{ linking ? 'Linking to an existing note. ' : '' }}{{ hint }}
            <button
                v-if="linking"
                @click="linking = undefined"
            >
                Cancel
            </button>
        </small>
    </div>
    <Teleport
        v-if="cursor && editing"
        to="body"
    >
        <span
            class="annotation-caret"
            :style="caret"
            aria-hidden="true"
        />
    </Teleport>
    <slot
        :markers="markers"
        :editing="editing"
    />
    <div
        v-if="tooltip"
        role="tooltip"
        class="annotation-tip"
        :key="tooltip.number"
        :style="placement"
        @mouseenter="cancelHide"
        @mouseleave="scheduleHide"
        @focus="cancelHide"
        @blur="hide"
        @click.stop
    >
        {{ tooltip.number }}. {{ tooltip.note.body || 'Empty note' }}
    </div>
    <section
        v-if="loggedIn"
        class="annotation-notes"
    >
        <div class="notes-heading">
            <button
                :aria-expanded="open"
                @click="open = !open"
            >
                Annotations
                <svg
                    class="notes-chevron"
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.7"
                    aria-hidden="true"
                >
                    <path d="m3 6 5 5 5-5" />
                </svg>
            </button>
            <button
                v-if="open"
                type="button"
                :aria-pressed="editing"
                :aria-label="editing ? 'Done editing annotations' : 'Edit annotations'"
                @click="toggle"
            >
                <AnnotationPen />
            </button>
            <small role="status">{{ status }}</small>
            <button
                v-if="failed || (!ready && status)"
                @click="ready ? save() : load()"
            >
                Retry
            </button>
        </div>
        <template v-if="open">
            <label class="public-annotations">
                <input
                    v-model="showPublic"
                    role="switch"
                    type="checkbox"
                    @change="loadPublic"
                />
                Show public annotations
            </label>
            <small
                v-if="publicMessage"
                role="status"
                >{{ publicMessage }}</small
            >
            <template
                v-for="(group, i) in sections"
                :key="i"
            >
                <h3 v-if="i && group.length">Orphaned notes</h3>
                <div
                    v-if="group.length"
                    class="notes-list"
                >
                    <div
                        v-for="note in group"
                        :key="notes.includes(note) ? note.id : linked.get(note)?.[0]?.number"
                        class="annotation-entry"
                    >
                        <div
                            v-if="!i"
                            class="note-margin"
                        >
                            <button
                                class="note-reference"
                                v-for="item in linked.get(note)"
                                :key="item.number"
                                :aria-label="'Go to footnote ' + item.number"
                                @click="jump(item)"
                            >
                                {{ item.number }}
                            </button>
                        </div>
                        <div class="note-content">
                            <div
                                v-if="!i || editing"
                                class="note-meta"
                            >
                                <span
                                    v-if="!i"
                                    class="note-quote"
                                    >{{ excerpt(note) }}</span
                                >

                                <template v-if="editing && notes.includes(note)">
                                    <button
                                        aria-label="Link another reference"
                                        :disabled="note.anchors.length >= 30"
                                        @click="link(note)"
                                    >
                                        +
                                    </button>
                                    <button
                                        v-if="i"
                                        @click="remove(note)"
                                    >
                                        Delete
                                    </button>
                                </template>
                                <button
                                    v-if="!i && notes.includes(note)"
                                    class="note-visibility"
                                    :class="{ shared: note.shared }"
                                    :aria-expanded="sharing === note"
                                    aria-haspopup="dialog"
                                    @click="openSharing(note)"
                                >
                                    <svg
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="1.8"
                                        aria-hidden="true"
                                    >
                                        <g v-if="note.shared">
                                            <circle
                                                cx="12"
                                                cy="12"
                                                r="9.5"
                                            />
                                            <ellipse
                                                cx="12"
                                                cy="12"
                                                rx="4"
                                                ry="9.5"
                                            />
                                            <path d="M3 12h18" />
                                        </g>
                                        <g v-else>
                                            <rect
                                                x="5"
                                                y="10"
                                                width="14"
                                                height="11"
                                                rx="2"
                                            />
                                            <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" />
                                        </g>
                                    </svg>
                                    {{ note.shared ? 'Public' : 'Private' }}
                                    <svg
                                        width="12"
                                        height="12"
                                        viewBox="0 0 12 12"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="1.5"
                                        aria-hidden="true"
                                    >
                                        <path d="m2 4 4 4 4-4" />
                                    </svg>
                                </button>
                                <small v-else-if="!notes.includes(note)">Public note</small>
                            </div>
                            <template v-if="editing && notes.includes(note)">
                                <textarea
                                    :id="note.id"
                                    v-model="note.body"
                                    aria-label="Annotation note"
                                    rows="3"
                                    maxlength="5000"
                                    placeholder="Write a note…"
                                    @input="editNote(note)"
                                    @blur="save"
                                />
                                <button
                                    v-if="note.anchors.length > (linked.get(note)?.length || 0)"
                                    @click="detach(note)"
                                >
                                    Detach all references and keep private
                                </button>
                            </template>
                            <p v-else>{{ note.body || 'Empty note' }}</p>
                        </div>
                    </div>
                </div>
            </template>
            <button
                v-if="editing && ready && !linking"
                :disabled="notes.length >= 200"
                @click="add(true)"
            >
                + New annotation
            </button>
        </template>
        <dialog
            ref="sharingDialog"
            class="note-sharing"
            aria-labelledby="sharing-title"
            aria-describedby="sharing-description"
            closedby="any"
            @close="sharing = undefined"
        >
            <template v-if="sharing">
                <h2 id="sharing-title">{{ sharing.shared ? 'Make this note private?' : 'Make this note public?' }}</h2>
                <p id="sharing-description">
                    {{
                        sharing.shared
                            ? 'Only you’ll be able to read this note. Its footnotes will stay in your prayer.'
                            : 'Anyone signed in who can open this prayer can read this note and future edits. Your name stays hidden.'
                    }}
                </p>
                <div class="sharing-actions">
                    <button
                        autofocus
                        @click="sharingDialog?.close()"
                    >
                        Cancel
                    </button>
                    <button
                        class="confirm-sharing"
                        @click="changeVisibility(sharing)"
                    >
                        {{ sharing.shared ? 'Make private' : 'Make public' }}
                    </button>
                </div>
            </template>
        </dialog>
        <dialog
            ref="dialog"
            aria-label="Remove annotation"
        >
            <template v-if="removal">
                <p>{{ linked.has(removal) ? 'Remove this footnote?' : 'Delete this note?' }}</p>
                <button @click="dialog?.close()">Cancel</button>
                <button
                    v-if="removingLink"
                    @click="unlink(removingLink)"
                >
                    Remove this reference only
                </button>
                <button
                    v-else-if="linked.has(removal)"
                    @click="detach(removal)"
                >
                    Keep as orphaned note
                </button>
                <button
                    v-if="!removingLink"
                    @click="discard(removal)"
                >
                    Delete note
                </button>
            </template>
        </dialog>
    </section>
</template>
<style>
.annotation-caret {
    position: absolute;
    width: 2px;
    pointer-events: none;
    background: var(--color-text);
    z-index: 2;
}

.annotation-tools,
.annotation-notes,
.annotation-tip {
    color: var(--color-text);
    font-size: 1.6rem;
    line-height: 1.5;
}
.annotation-tools,
.annotation-notes {
    & button {
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: 0.8rem;
        color: inherit;
        padding: 0.6rem 1rem;
        min-width: 4rem;
        min-height: 4rem;
        cursor: pointer;
    }
    & button:disabled {
        opacity: 0.45;
        cursor: default;
    }
    & button:hover:not(:disabled),
    & button[aria-pressed='true'] {
        background: var(--color-surface-2);
    }
    & label {
        cursor: pointer;
    }
}
.annotation-tools {
    justify-self: end;
    max-width: 100%;
    text-align: right;
    pointer-events: none;
    &.expanded {
        position: sticky;
        top: 7rem;
        z-index: 4;
    }
    & .annotation-bar {
        display: flex;
        width: fit-content;
        margin-left: auto;
        pointer-events: auto;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: 1rem;
        padding: 0.3rem;
        & button {
            display: grid;
            place-items: center;
            border: 0;
            background: transparent;
            font-size: 2rem;
            line-height: 1;
        }
    }
    & .annotation-hint {
        display: block;
        margin-top: 0.5rem;
        font-size: 1.35rem;
        color: var(--color-text-muted);
        background: var(--color-bg);
        padding: 0.2rem 0.5rem;
        border-radius: 0.4rem;
        overflow-wrap: anywhere;
        & button {
            pointer-events: auto;
        }
    }
}
.public-annotations {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    width: fit-content;
    min-height: 4.4rem;
    font-size: 1.5rem;
    & input {
        appearance: none;
        cursor: pointer;
        margin: 0;
        width: 3.8rem;
        height: 2.2rem;
        border-radius: 2rem;
        background: var(--color-surface-2);
        border: 1px solid var(--color-border-2);
        display: grid;
        align-items: center;
        padding-inline: 0.3rem;
        box-sizing: border-box;
        &::before {
            content: '';
            width: 1.4rem;
            height: 1.4rem;
            background: var(--color-text);
            border-radius: 50%;
        }
        &:checked {
            background: var(--note-ink);
            border-color: var(--note-ink);
            &::before {
                transform: translateX(1.6rem);
                background: var(--color-surface);
            }
        }
        &:focus-visible {
            outline: 2px solid var(--note-ink);
            outline-offset: 3px;
        }
        @media (prefers-reduced-motion: no-preference) {
            &::before {
                transition: transform 150ms ease;
            }
        }
        @media (forced-colors: active) {
            appearance: auto;
            &::before {
                display: none;
            }
        }
    }
}
[data-annotating] [data-passage] {
    user-select: text;
    -webkit-user-select: text;
    cursor: text;
    scroll-margin-top: 18rem;
}
[data-annotating] {
    scroll-margin-top: 18rem;
}
.footnote {
    display: inline;
    padding: 0 0.13em;
    border: 0;
    background: none;
    color: var(--color-text-muted);
    cursor: pointer;
    font-size: 0.62em;
    vertical-align: super;
    line-height: 1.3;
    font-weight: 500;
    user-select: none;
    &::before {
        content: '[' attr(data-reference) ']';
    }
    &:hover,
    &:focus {
        color: var(--color-text);
        text-decoration: underline;
    }
}
.annotation-tip,
.annotation-notes dialog {
    background: var(--color-surface);
    color: var(--color-text);
    border: 1px solid var(--color-border);
    border-radius: 1rem;
    padding: 1.4rem;
    box-shadow: 0 6px 24px #0002;
}
.annotation-tip {
    position: fixed;
    z-index: 100;
    --tip-width: min(38rem, 100vw - 24px);
    box-sizing: border-box;
    width: var(--tip-width);
    left: clamp(12px, var(--anchor) - 10rem, 100vw - var(--tip-width) - 12px);
    overscroll-behavior: contain;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}
.annotation-notes {
    padding-block: 2rem;
    border-top: 1px solid var(--color-border);
    & small,
    & label {
        margin-inline: 1rem;
    }
    & dialog {
        margin: auto;
    }
    & dialog::backdrop {
        background: #0006;
    }
    & button {
        margin: 0.3rem;
    }
    & textarea {
        display: block;
        width: 100%;
        padding: 1rem;
        background: var(--color-surface);
        color: inherit;
        border: 1px solid var(--color-border);
        border-radius: 0.8rem;
        font: inherit;
        resize: vertical;
    }
    & p {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
    }
}
.notes-heading {
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
    & button[aria-pressed] {
        display: grid;
        place-items: center;
    }
    & button[aria-expanded] {
        display: flex;
        align-items: center;
        gap: 1rem;
        font-size: 2rem;
        font-weight: 650;
        margin: 0;
        padding: 0.5rem 0;
        border: none;
        background: transparent;
        &[aria-expanded='false'] .notes-chevron {
            transform: rotate(-90deg);
        }
    }
    & small {
        color: var(--color-text-muted);
        margin-left: auto;
    }
}
.annotation-notes h3 {
    font-size: 1.6rem;
    margin-top: 2.4rem;
}
.annotation-notes {
    --note-ink: color-mix(in srgb, var(--color-text) 58%, #cb8d30);
}
.notes-list {
    --note-rule: color-mix(in srgb, var(--color-border) 84%, #cb9852);
    margin: 1rem 0 2rem;
    padding-inline: clamp(1rem, 3vw, 2.6rem);
    background: color-mix(in srgb, var(--color-surface) 97%, #eba849);
    border: 1px solid var(--note-rule);
    border-radius: 1.2rem;
}
.annotation-entry {
    display: flex;
    align-items: flex-start;
    gap: 1.2rem;
    padding-block: 2rem;
    & + & {
        border-top: 1px solid var(--note-rule);
    }
    & p,
    & textarea {
        font-size: 1.8rem;
        line-height: 1.55;
        margin: 0;
    }
    & textarea {
        margin-top: 0.8rem;
        background: var(--color-bg);
        border-radius: 0.4rem;
    }
}
.note-margin {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 4rem;
    margin-top: -0.8rem;
    & .note-reference {
        margin: 0;
        padding: 0;
        color: var(--note-ink);
        border: 1px solid color-mix(in srgb, var(--note-ink) 16%, transparent);
        background: color-mix(in srgb, var(--note-ink) 11%, transparent);
        font-size: 1.5rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }
}
.note-content {
    flex: 1;
    min-width: 0;
}
.note-meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.8rem;
    margin-bottom: 0.5rem;
    font-size: 1.5rem;
    color: color-mix(in srgb, var(--color-text) 18%, var(--color-text-muted));
    & button,
    & small,
    & label {
        margin: 0;
    }
    & button {
        padding: 0.2rem 0.7rem;
        min-height: 3.6rem;
        min-width: 3.6rem;
    }
    & .note-visibility {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        background: transparent;
        border-color: transparent;
        font-size: 1.4rem;
        margin-left: auto;
        &.shared {
            color: var(--note-ink);
        }
        &[aria-expanded='true'] {
            background: var(--color-bg);
        }
    }
}
.annotation-notes dialog.note-sharing {
    width: min(40rem, calc(100vw - 3.2rem));
    padding: 2.4rem;
    border-radius: 1.6rem;
    border-color: var(--color-border-2);
    &::backdrop {
        background: #0008;
        backdrop-filter: blur(3px);
    }
    & h2 {
        font-size: 2rem;
        font-weight: 650;
        margin: 0;
    }
    & p {
        margin: 0.8rem 0 2.4rem;
        color: color-mix(in srgb, var(--color-text) 38%, var(--color-text-muted));
        font-size: 1.6rem;
        line-height: 1.55;
    }
    & .sharing-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 1rem;
    }
    & button {
        margin: 0;
        padding: 0.8rem 1.5rem;
        min-height: 4.4rem;
        font-size: 1.5rem;
    }
    & .confirm-sharing,
    & .confirm-sharing:hover:not(:disabled) {
        background: var(--note-ink);
        color: var(--color-surface);
        font-weight: 600;
    }
}
.note-quote {
    flex: 1 1 8rem;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--note-ink);
    font:
        italic 1.6rem/2.4rem Georgia,
        serif;
}
</style>
