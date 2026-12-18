/*
Copyright 2021-2024 NHS England

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.

SPDX-License-Identifier: Apache-2.0
*/
import { Textarea } from '@mantine/core';
import { RichTextEditor } from '@mantine/tiptap';
import { IconCode, IconEye, IconLinkPlus } from '@tabler/icons-react';
import Link from '@tiptap/extension-link';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import type { KeyboardEvent as ReactKeyboardEvent, ReactElement } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FindDialogItem, FindSearchPage, FindSearchRequest } from './find-dialog';
import { DictionaryItemLinkDialog } from './dictionary-item-link-dialog';

export interface HtmlEditorProps {
  value: string;
  onChange: (value: string) => void;
  stickyOffset?: number;
  contentMinHeight?: number | string;
  onDictionaryItemSearch?: (request: FindSearchRequest) => Promise<FindSearchPage>;
  filterPreviewHtml?: (html: string) => Promise<string>;
}

function isDictionaryInsertShortcut(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && event.code === 'Space';
}

function isAllowedUri(url: string, defaultValidate: (url: string) => boolean): boolean {
  return /^[a-z]{2}:/i.test(url) || defaultValidate(url);
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character] ?? character
  );
}

function buildDictionaryItemLinkHtml(item: FindDialogItem): string {
  const classAttribute = item.stereotype ? ` class="${escapeHtml(item.stereotype)}"` : '';
  return `<a${classAttribute} href="${escapeHtml(item.mauroPath)}">${escapeHtml(item.name)}</a>`;
}

export function HtmlEditor({
  value,
  onChange,
  stickyOffset = 60,
  contentMinHeight,
  onDictionaryItemSearch,
  filterPreviewHtml
}: HtmlEditorProps): ReactElement {
  const [sourceMode, setSourceMode] = useState(false);
  const [sourceValue, setSourceValue] = useState(value);
  const [previewValue, setPreviewValue] = useState(value);
  const [insertDictionaryDialogOpen, setInsertDictionaryDialogOpen] = useState(false);
  const latestEditorValueRef = useRef<string | null>(null);

  const openInsertDictionaryDialog = useCallback(() => {
    if (!onDictionaryItemSearch) {
      return;
    }
    setInsertDictionaryDialogOpen(true);
  }, [onDictionaryItemSearch]);

  useEffect(() => {
    let cancelled = false;

    if (sourceMode || !filterPreviewHtml) {
      setPreviewValue(value);
      return () => {
        cancelled = true;
      };
    }

    void filterPreviewHtml(value)
      .then((filteredValue) => {
        if (!cancelled) {
          setPreviewValue(filteredValue);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          console.error('Failed to filter preview HTML links.', error);
          setPreviewValue(value);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [filterPreviewHtml, sourceMode, value]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      Link.configure({
        openOnClick: false,
        isAllowedUri: (url, { defaultValidate }) => isAllowedUri(url, defaultValidate)
      }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell
    ],
    content: previewValue,
    onUpdate: ({ editor: currentEditor }) => {
      if (!sourceMode) {
        const currentValue = currentEditor.getHTML();
        latestEditorValueRef.current = currentValue;
        onChange(currentValue);
      }
    }
  });

  useEffect(() => {
    if (sourceMode) {
      setSourceValue(value);
      return;
    }

    if (!editor) {
      return;
    }

    if (latestEditorValueRef.current === value) {
      return;
    }

    if (editor.getHTML() !== previewValue) {
      editor.commands.setContent(previewValue, { emitUpdate: false });
    }
  }, [editor, previewValue, sourceMode, value]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    const element = editor.view.dom;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isDictionaryInsertShortcut(event)) {
        return;
      }

      event.preventDefault();
      openInsertDictionaryDialog();
    };

    element.addEventListener('keydown', onKeyDown);
    return () => element.removeEventListener('keydown', onKeyDown);
  }, [editor, openInsertDictionaryDialog]);

  const toggleSourceMode = () => {
    if (!sourceMode) {
      setSourceValue(editor?.getHTML() ?? value);
      setSourceMode(true);
      return;
    }

    editor?.commands.setContent(sourceValue, { emitUpdate: false });
    onChange(sourceValue);
    setSourceMode(false);
  };

  const handleSourceEditorKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (!isDictionaryInsertShortcut(event.nativeEvent)) {
      return;
    }

    event.preventDefault();
    openInsertDictionaryDialog();
  };

  const handleDictionaryItemSelect = useCallback(
    (item: FindDialogItem) => {
      const linkHtml = buildDictionaryItemLinkHtml(item);

      if (sourceMode) {
        const nextValue = `${sourceValue}${linkHtml}`;
        setSourceValue(nextValue);
        onChange(nextValue);
      } else {
        editor?.chain().insertContent(linkHtml).run();
      }

      setInsertDictionaryDialogOpen(false);
    },
    [editor, onChange, sourceMode, sourceValue]
  );

  return (
    <>
      <RichTextEditor
        editor={editor}
        styles={{
          content: {
            minHeight: contentMinHeight,
            '& table': {
              borderCollapse: 'collapse',
              tableLayout: 'fixed',
              width: '100%'
            },
            '& td, & th': {
              border: '1px solid var(--mantine-color-gray-4)',
              padding: '0.5rem',
              verticalAlign: 'top'
            },
            '& th': {
              backgroundColor: 'var(--mantine-color-gray-0)',
              fontWeight: 600
            }
          }
        }}
      >
        <RichTextEditor.Toolbar sticky stickyOffset={stickyOffset}>
          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Control
              onClick={toggleSourceMode}
              aria-label={sourceMode ? 'Switch to visual mode' : 'Switch to source code mode'}
              title={sourceMode ? 'Visual mode' : 'Source code mode'}
            >
              {sourceMode ? <IconEye size={16} stroke={2} /> : <IconCode size={16} stroke={2} />}
            </RichTextEditor.Control>
          </RichTextEditor.ControlsGroup>

          {!sourceMode && (
            <>
              <RichTextEditor.ControlsGroup>
                <RichTextEditor.Bold />
                <RichTextEditor.Italic />
                <RichTextEditor.Underline />
                <RichTextEditor.Strikethrough />
                <RichTextEditor.ClearFormatting />
              </RichTextEditor.ControlsGroup>
              <RichTextEditor.ControlsGroup>
                <RichTextEditor.H1 />
                <RichTextEditor.H2 />
                <RichTextEditor.H3 />
              </RichTextEditor.ControlsGroup>
              <RichTextEditor.ControlsGroup>
                <RichTextEditor.BulletList />
                <RichTextEditor.OrderedList />
                <RichTextEditor.Blockquote />
              </RichTextEditor.ControlsGroup>
              <RichTextEditor.ControlsGroup>
                <RichTextEditor.Control
                  aria-label='Insert table'
                  title='Insert table'
                  onClick={() =>
                    editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
                  }
                >
                  Table
                </RichTextEditor.Control>
                <RichTextEditor.Control
                  aria-label='Add table row'
                  title='Add table row'
                  onClick={() => editor?.chain().focus().addRowAfter().run()}
                >
                  + Row
                </RichTextEditor.Control>
                <RichTextEditor.Control
                  aria-label='Add table column'
                  title='Add table column'
                  onClick={() => editor?.chain().focus().addColumnAfter().run()}
                >
                  + Col
                </RichTextEditor.Control>
                <RichTextEditor.Control
                  aria-label='Delete table'
                  title='Delete table'
                  onClick={() => editor?.chain().focus().deleteTable().run()}
                >
                  Del Table
                </RichTextEditor.Control>
              </RichTextEditor.ControlsGroup>
              <RichTextEditor.ControlsGroup>
                <RichTextEditor.Link />
                <RichTextEditor.Unlink />
              </RichTextEditor.ControlsGroup>
            </>
          )}

          <RichTextEditor.ControlsGroup>
            <RichTextEditor.Control
              onClick={openInsertDictionaryDialog}
              aria-label='Insert Link to Dictionary Item'
              title='Insert Link to Dictionary Item'
              disabled={!onDictionaryItemSearch}
            >
              <IconLinkPlus size={16} stroke={2} />
            </RichTextEditor.Control>
          </RichTextEditor.ControlsGroup>
        </RichTextEditor.Toolbar>

        {sourceMode ? (
          <Textarea
            minRows={12}
            autosize
            value={sourceValue}
            onChange={(event) => setSourceValue(event.currentTarget.value)}
            onKeyDown={handleSourceEditorKeyDown}
            aria-label='HTML source editor'
          />
        ) : (
          <RichTextEditor.Content />
        )}
      </RichTextEditor>

      {onDictionaryItemSearch ? (
        <DictionaryItemLinkDialog
          opened={insertDictionaryDialogOpen}
          onClose={() => setInsertDictionaryDialogOpen(false)}
          onSearch={onDictionaryItemSearch}
          onSelect={handleDictionaryItemSelect}
        />
      ) : null}
    </>
  );
}
