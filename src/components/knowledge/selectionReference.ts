import type { Editor } from '@tiptap/core';

const editors = new WeakMap<Element, Editor>();

export function registerReferenceEditor(editor: Editor) {
    const element = editor.view.dom;
    editors.set(element, editor);
    editor.on('destroy', () => { editors.delete(element); });
}

// Capture the original document, not whichever pane has focus after lookup.
export function captureReference(range: Range) {
    const start = range.startContainer;
    const root = (start instanceof Element ? start : start.parentElement)?.closest('.ProseMirror');
    const editor = root && editors.get(root);
    if (!editor?.isEditable || !root.contains(range.endContainer)) return;
    const doc = editor.state.doc;
    const from = editor.view.posAtDOM(start, range.startOffset);
    const to = editor.view.posAtDOM(range.endContainer, range.endOffset);
    if (from >= to || !doc.resolve(from).sameParent(doc.resolve(to))) return;
    const label = range.toString().trim();
    const text = doc.textBetween(from, to, '\n', '\ufffc');
    if (!label || text.trim() !== label || label.length > 200) return;
    const left = from + text.indexOf(label);
    return (id: number) => {
        if (editor.isDestroyed || !editor.isEditable || editor.state.doc !== doc || !root.getClientRects().length) return false;
        return editor.chain().focus().setTextSelection({ from: left, to: left + label.length })
            .insertReference({ refId: String(id), refType: 'knowledge', label, displayMode: 'citation' }).run();
    };
}
