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
import {
  Box,
  Button,
  FileInput,
  Group,
  Modal,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title
} from '@mantine/core';
import type { FormEvent, ReactElement } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FindSearchPage, FindSearchRequest } from './find-dialog';
import { HtmlEditor } from './html-editor';
import styles from './import-data-set-from-tos-dialog.module.scss';

export interface ImportDataSetFromTosData {
  folder: string;
  folderId: string;
  dataSetName: string;
  description: string;
  file: File;
}

export interface ImportDataSetFromTosFolderOption {
  id: string;
  name: string;
}

export interface ImportDataSetFromTosDialogProps {
  opened: boolean;
  onClose: () => void;
  currentFolderId: string;
  currentFolder?: string;
  folderOptions?: ImportDataSetFromTosFolderOption[];
  onDictionaryItemSearch?: (request: FindSearchRequest) => Promise<FindSearchPage>;
  onSubmit?: (data: ImportDataSetFromTosData) => void | Promise<void>;
  title?: string;
}

export function ImportDataSetFromTosDialog({
  opened,
  onClose,
  currentFolderId,
  currentFolder = '',
  folderOptions = [],
  onDictionaryItemSearch,
  onSubmit,
  title = 'Import a new Data Set from TOS'
}: ImportDataSetFromTosDialogProps): ReactElement {
  const [folderId, setFolderId] = useState(currentFolderId);
  const [dataSetName, setDataSetName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const fileInputRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (opened) {
      setFolderId(currentFolderId);
      setDataSetName('');
      setDescription('');
      setFile(null);
      setSubmitting(false);
      setSubmitError('');
    }
  }, [opened, currentFolderId]);

  useEffect(() => {
    const el = fileInputRef.current;
    if (!el) {
      return;
    }
    const handler = (e: Event) => {
      const customEvent = e as unknown as { target?: { files?: FileList | File[] } };
      if (customEvent.target?.files?.[0]) {
        setFile(customEvent.target.files[0]);
      }
    };
    el.addEventListener('change', handler);
    return () => el.removeEventListener('change', handler);
  }, []);

  const options = useMemo(() => {
    const folders = [{ id: currentFolderId, name: currentFolder }, ...folderOptions].filter(
      (item) =>
        typeof item?.id === 'string' &&
        typeof item.name === 'string' &&
        item.id.trim().length > 0 &&
        item.name.trim().length > 0
    );
    return Array.from(new Map(folders.map((item) => [item.id, item])).values()).map((item) => ({
      value: item.id,
      label: item.name
    }));
  }, [currentFolder, currentFolderId, folderOptions]);

  const selectedFolder = options.find((option) => option.value === folderId);
  const isComplete = Boolean(selectedFolder && dataSetName.trim().length > 0 && file);

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!isComplete || !selectedFolder || !file || submitting) {
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      await onSubmit?.({
        folder: selectedFolder.label,
        folderId,
        dataSetName: dataSetName.trim(),
        description,
        file
      });
      onClose();
    } catch (error: unknown) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to import the data set.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title}
      size='95%'
      centered
      styles={{
        content: {
          display: 'flex',
          flexDirection: 'column',
          height: '90vh',
          maxHeight: '92vh'
        },
        body: {
          flex: 1,
          overflowY: 'auto',
          padding: '1rem 1.5rem'
        },
        title: {
          fontSize: '1.4rem',
          fontWeight: 800
        }
      }}
    >
      <form onSubmit={handleSubmit}>
        <Stack gap='md'>
          <Box className={styles.importSection}>
            <Title order={4} className={styles.importSectionHeader}>
              Import Parameters
            </Title>
            <Table className={styles.importSectionTable} withTableBorder withColumnBorders>
              <Table.Tbody>
                <Table.Tr>
                  <Table.Td w='220' fw={600}>Folder</Table.Td>
                  <Table.Td>
                    <Select
                      aria-label='Folder'
                      placeholder='Select a folder'
                      data={options}
                      value={folderId}
                      onChange={(val) => setFolderId(val ?? '')}
                      allowDeselect={false}
                      required
                    />
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w='220' fw={600}>Data Set Name</Table.Td>
                  <Table.Td>
                    <TextInput
                      aria-label='Data Set Name'
                      placeholder='Enter data set name'
                      value={dataSetName}
                      onChange={(event) => setDataSetName(event.currentTarget.value)}
                      required
                    />
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w='220' fw={600}>Description</Table.Td>
                  <Table.Td>
                    <HtmlEditor
                      value={description}
                      onChange={setDescription}
                      onDictionaryItemSearch={onDictionaryItemSearch}
                      contentMinHeight={320}
                    />
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w='220' fw={600}>TOS Upload</Table.Td>
                  <Table.Td>
                    <FileInput
                      ref={fileInputRef}
                      aria-label='TOS Upload'
                      placeholder='Upload a file'
                      value={file}
                      onChange={setFile}
                      clearable
                      required
                    />
                  </Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
          </Box>

          {submitError ? (
            <Text c='red' role='alert'>
              {submitError}
            </Text>
          ) : null}

          <Group justify='flex-end' gap='sm'>
            <Button variant='default' onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type='submit' disabled={!isComplete} loading={submitting}>
              Submit
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
