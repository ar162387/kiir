import { documentAssets, emptyDocument, validateDocument, type EditorNode } from './content-types.ts';

export function programIntroDocument(document: EditorNode | null | undefined, legacy?: string | null): EditorNode {
  if (document) {
    try {
      validateProgramIntro(document);
      return document;
    } catch {
      // A malformed stored document can still use the original plain text.
    }
  }
  if (!legacy?.trim()) return emptyDocument;
  return {
    type: 'doc',
    content: legacy.split(/\r?\n/).map(line => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  };
}

export function validateProgramIntro(document: EditorNode) {
  validateDocument(document);
  if (document.type !== 'doc' || documentAssets(document).length || programIntroText(document).length > 6000) {
    throw new Error('Use up to 6,000 characters of formatted text in each introduction.');
  }
}

export function programIntroText(document: EditorNode): string {
  function text(node: EditorNode): string {
    if (node.type === 'hardBreak') return '\n';
    return node.text ?? (node.content ?? []).map(text).join(node.type === 'paragraph' || node.type === 'heading' ? '' : '\n');
  }
  return text(document).trim();
}
