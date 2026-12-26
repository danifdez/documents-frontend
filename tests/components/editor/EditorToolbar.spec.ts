import { paneKey } from '../../../src/composables/useWorkbench';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import EditorToolbar from '../../../src/components/editor/EditorToolbar.vue';

const TABLE_COMMANDS = [
    'insertTable',
    'addRowBefore',
    'addRowAfter',
    'deleteRow',
    'addColumnBefore',
    'addColumnAfter',
    'deleteColumn',
    'mergeCells',
    'splitCell',
    'toggleHeaderRow',
    'deleteTable',
] as const;

const createFakeEditor = ({ inTable }: { inTable: boolean }) => {
    const calls: string[] = [];
    type Command = typeof TABLE_COMMANDS[number];
    type Chain = Partial<Record<Command, () => Chain>> & {
        focus: () => Chain;
        run: () => boolean;
    };
    const chain: Chain = { focus: () => chain, run: () => true };
    for (const name of TABLE_COMMANDS) {
        chain[name] = () => {
            calls.push(name);
            return chain;
        };
    }

    const editor = {
        isActive: (name: string) => name === 'table' && inTable,
        can: () => ({ mergeCells: () => inTable, splitCell: () => false }),
        chain: () => chain,
        getAttributes: () => ({}),
        state: { selection: {}, doc: { textBetween: () => '' } },
        on: vi.fn(),
        off: vi.fn(),
    };

    return { editor, calls };
};

const mountToolbar = (inTable: boolean) => {
    const { editor, calls } = createFakeEditor({ inTable });
    const wrapper = mount(EditorToolbar, { props: { editor, context: 'document' } });
    return { wrapper, calls };
};

const findButton = (wrapper: ReturnType<typeof mountToolbar>['wrapper'], title: string) =>
    wrapper.findAll('button').find((button) => button.attributes('title') === title);

describe('EditorToolbar table menu', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
    });

    it('opens contextual table options from a document pane and dismisses them outside', async () => {
        const { editor } = createFakeEditor({ inTable: true });
        const wrapper = mount(EditorToolbar, {
            attachTo: document.body,
            props: { editor, context: 'document' },
            global: { provide: { [paneKey as symbol]: {} } },
        });
        try {
            await wrapper.get('button[title="Table options"]').trigger('click');
            expect(wrapper.text()).toContain('Insert row above');
            document.body.click();
            await wrapper.vm.$nextTick();
            expect(wrapper.text()).not.toContain('Insert row above');
        } finally {
            wrapper.unmount();
        }
    });

    it('inserts a table when the cursor is outside a table', async () => {
        const { wrapper, calls } = mountToolbar(false);

        await findButton(wrapper, 'Table')!.trigger('click');

        expect(calls).toContain('insertTable');
        expect(wrapper.text()).not.toContain('Insert row above');
    });

    it('opens the table menu when the cursor is inside a table', async () => {
        const { wrapper, calls } = mountToolbar(true);

        await findButton(wrapper, 'Table')!.trigger('click');

        expect(calls).not.toContain('insertTable');
        expect(wrapper.text()).toContain('Insert row above');
        expect(wrapper.text()).toContain('Delete table');
    });

    it('runs the selected table command and closes the menu', async () => {
        const { wrapper, calls } = mountToolbar(true);

        await findButton(wrapper, 'Table')!.trigger('click');
        const rowAbove = wrapper.findAll('button').find((button) => button.text() === 'Insert row above');
        await rowAbove!.trigger('click');

        expect(calls).toContain('addRowBefore');
        expect(wrapper.text()).not.toContain('Insert row above');
    });

    it('disables split cell when the current cell is not merged', async () => {
        const { wrapper } = mountToolbar(true);

        await findButton(wrapper, 'Table')!.trigger('click');
        const splitCell = wrapper.findAll('button').find((button) => button.text() === 'Split cell');

        expect(splitCell!.attributes('disabled')).toBeDefined();
    });
});
