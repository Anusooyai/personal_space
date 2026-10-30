// src/editor/Divider.js
// A custom TipTap atom node for decorative dividers inside a note.
// Three variants: 'solid' | 'dotted' | 'star'
//
// Usage:
//   editor.chain().focus().insertDivider('solid').run()
//   editor.chain().focus().insertDivider('dotted').run()
//   editor.chain().focus().insertDivider('star').run()

import { Node, mergeAttributes } from '@tiptap/core'

export const Divider = Node.create({
  name: 'divider',

  // Block level (goes between paragraphs)
  group: 'block',

  // atom = true means it can't be typed into — it's a single unit
  atom: true,

  // ── Attributes ────────────────────────────────────────────
  addAttributes() {
    return {
      // Which visual style to render
      variant: {
        default: 'solid',
        parseHTML: (element) => element.getAttribute('data-variant') || 'solid',
        renderHTML: (attributes) => ({ 'data-variant': attributes.variant }),
      },
    }
  },

  // ── HTML serialisation ────────────────────────────────────
  parseHTML() {
    return [{ tag: 'div[data-type="divider"]' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'divider',
        'data-variant': node.attrs.variant,
        class: 'divider-node',
        contenteditable: 'false',  // not editable
      }),
    ]
  },

  // ── Commands ──────────────────────────────────────────────
  addCommands() {
    return {
      /**
       * Insert a divider with the given variant.
       * @example editor.chain().focus().insertDivider('star').run()
       */
      insertDivider:
        (variant = 'solid') =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: { variant },
          })
        },
    }
  },
})
