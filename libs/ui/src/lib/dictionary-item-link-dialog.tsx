import { Button, Group, Text } from '@mantine/core';
import type { ReactElement } from 'react';
import { FindDialog, FindDialogItem, FindSearchPage, FindSearchRequest } from './find-dialog';

export interface DictionaryItemLinkDialogProps {
  opened: boolean;
  onClose: () => void;
  onSearch: (request: FindSearchRequest) => Promise<FindSearchPage>;
  onSelect: (item: FindDialogItem) => void;
}

export function DictionaryItemLinkDialog({
  opened,
  onClose,
  onSearch,
  onSelect
}: DictionaryItemLinkDialogProps): ReactElement {
  return (
    <FindDialog
      opened={opened}
      onClose={onClose}
      onSearch={onSearch}
      onSelect={onSelect}
      title='Insert Link to Dictionary Item'
      placeholder='Search dictionary items'
      renderFooter={
        <Group justify='space-between'>
          <Text size='sm' c='dimmed'>
            Select an item to insert a preview link.
          </Text>
          <Button variant='default' onClick={onClose}>
            Cancel
          </Button>
        </Group>
      }
    />
  );
}
