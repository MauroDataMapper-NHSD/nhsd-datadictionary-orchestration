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
