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
import { notifications } from '@mantine/notifications';
import { saveAs } from 'file-saver';
import { IconEdit, IconGripVertical, IconTrash } from '@tabler/icons-react';
import {
  clearUserSession,
  getOpenIdConnectRedirectUri,
  persistUserSession,
  restoreUserSession
} from './auth';
import { OpenIdConnectCallbackPage } from './openid-connect-callback';
import {
  BusinessDefinitionEditData,
  EditablePreviewType,
  ErrorStatePage,
  HomePage,
  PreviewDefaultPage,
  PreviewDetailPage,
  PreviewItemEditData,
  PreviewNationalCodeEditData,
  PreviewHomePage,
  PreviewIndexPage
} from './features';
import {
  ROUTES,
  STORAGE_KEYS,
  API_CONFIG,
  PATTERNS,
  ERROR_MESSAGES,
  NOTIFICATION_TITLES,
  NOTIFICATION_MESSAGES
} from './constants';
import styles from './app.module.scss';
import { BranchSummary, MauroModule, MauroStatus, OrchestrationApiClient } from 'api-client';
import { ReactElement, ReactNode, useCallback, useEffect, useState } from 'react';
import type { DragEvent } from 'react';
import { BranchesContext } from './branches-context';
import { Route, Routes, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Checkbox,
  Group,
  Modal,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title
} from '@mantine/core';
import {
  AppLayout,
  BranchPickerOption,
  FindSearchPage,
  FindSearchRequest,
  filterHtmlLinks,
  HtmlEditor,
  ImportDataSetFromTosData,
  PageDialog,
  PageOption,
  PublishMenuAction,
  OpenIdConnectProvider
} from 'ui';

const appVersion = import .meta.env.VITE_APP_VERSION ?? '1.0.0';
const mauroBaseUrl = import .meta.env.VITE_MAURO_BASE_URL ?? API_CONFIG.DEFAULT_BASE_URL;

const apiClient = new OrchestrationApiClient({ baseUrl: mauroBaseUrl });
let nextNationalCodeId = 0;

function createNationalCodeId(): string {
  nextNationalCodeId += 1;
  return `new-national-code-${nextNationalCodeId}`;
}

function getBranchLabel(branch: BranchSummary): string {
  return branch.modelVersionTag ?? branch.branchName ?? branch.name ?? branch.id ?? 'Unnamed branch';
}

function getBranchPickerOption(branch: BranchSummary): BranchPickerOption {
  return {
    value: branch.id,
    label: getBranchLabel(branch),
    icon: branch.modelVersionFinalised || branch.modelVersionTag ? 'version' : 'branch'
  };
}

function isFinalisedBranch(branch: BranchSummary | undefined): boolean {
  return !!branch?.modelVersionFinalised || !!branch?.modelVersionTag;
}

const previewEditFormConfiguration: Record<
  EditablePreviewType,
  { itemLabel: string; nameLabel: string; descriptionLabel: string }
> = {
  element: {
    itemLabel: 'Data Element',
    nameLabel: 'Data element name',
    descriptionLabel: 'Data element definition'
  },
  attribute: {
    itemLabel: 'Attribute',
    nameLabel: 'Attribute name',
    descriptionLabel: 'Attribute description'
  },
  class: {
    itemLabel: 'Class',
    nameLabel: 'Class name',
    descriptionLabel: 'Class description'
  },
  dataSet: {
    itemLabel: 'Data Set',
    nameLabel: 'Data set name',
    descriptionLabel: 'Data set description'
  },
  supportingInformation: {
    itemLabel: 'Supporting Information',
    nameLabel: 'Supporting information name',
    descriptionLabel: 'Supporting information description'
  },
  dataSetConstraint: {
    itemLabel: 'Data Set Constraint',
    nameLabel: 'Constraint name',
    descriptionLabel: 'Constraint description'
  },
  dataSetFolder: {
    itemLabel: 'Data Set Folder',
    nameLabel: 'Folder name',
    descriptionLabel: 'Folder description'
  }
};

function BusinessDefinitionEditForm({
  value,
  onChange,
  onDictionaryItemSearch,
  filterPreviewHtml
}: {
  value: BusinessDefinitionEditData;
  onChange: (next: BusinessDefinitionEditData) => void;
  onDictionaryItemSearch: (request: FindSearchRequest) => Promise<FindSearchPage>;
  filterPreviewHtml: (html: string) => Promise<string>;
}): ReactElement {
  const statusOptions: Array<BusinessDefinitionEditData['status']> = [
    'Preparatory',
    'Live',
    'Retired'
  ];

  return (
    <Stack gap="md">
      <Box className={styles.editSection}>
        <Title order={4} className={styles.editSectionHeader}>
          Publication Status
        </Title>
        <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td w="220" fw={600}>
                Status
              </Table.Td>
              <Table.Td>
                <Box maw={280}>
                  <Select
                    data={statusOptions}
                    value={value.status}
                    allowDeselect={false}
                    onChange={(status) =>
                      status &&
                      onChange({
                        ...value,
                        status: status as BusinessDefinitionEditData['status'],
                        retiredDate: status === 'Retired' ? value.retiredDate : ''
                      })
                    }
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
            {value.status === 'Retired' && (
              <Table.Tr>
                <Table.Td fw={600}>Retired Date</Table.Td>
                <Table.Td>
                  <Box maw={420}>
                    <TextInput
                      maxLength={50}
                      value={value.retiredDate}
                      onChange={(event) => onChange({ ...value, retiredDate: event.currentTarget.value })}
                    />
                  </Box>
                </Table.Td>
              </Table.Tr>
            )}
            <Table.Tr>
              <Table.Td fw={600}>Valid From</Table.Td>
              <Table.Td>
                <Box maw={420}>
                  <TextInput
                    maxLength={50}
                    value={value.validFrom}
                    onChange={(event) => onChange({ ...value, validFrom: event.currentTarget.value })}
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td fw={600}>Valid To</Table.Td>
              <Table.Td>
                <Box maw={420}>
                  <TextInput
                    maxLength={50}
                    value={value.validTo}
                    onChange={(event) => onChange({ ...value, validTo: event.currentTarget.value })}
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
          </Table.Tbody>
        </Table>
      </Box>

      <Box className={styles.editSection}>
        <Title order={4} className={styles.editSectionHeader}>
          Descriptions
        </Title>
        <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td w='220' fw={600}>
                Short Description
              </Table.Td>
              <Table.Td>
                <Stack gap='xs' maw={720}>
                  <Checkbox
                    label='Default short description'
                    checked={value.defaultShortDescription}
                    onChange={(event) =>
                      onChange({
                        ...value,
                        defaultShortDescription: event.currentTarget.checked
                      })
                    }
                  />
                  {value.defaultShortDescription ? (
                    <Text c='dimmed'>
                      Default short description will be generated automatically when available.
                    </Text>
                  ) : (
                    <Box maw={720}>
                      <TextInput
                        maxLength={100}
                        value={value.shortDescription}
                        onChange={(event) =>
                          onChange({
                            ...value,
                            shortDescription: event.currentTarget.value
                          })
                        }
                      />
                    </Box>
                  )}
                </Stack>
              </Table.Td>
            </Table.Tr>
             <Table.Tr>
               <Table.Td w="220" fw={600}>
                 Description
               </Table.Td>
               <Table.Td>
                <HtmlEditor
                  value={value.description}
                  onChange={(description) => onChange({ ...value, description })}
                  onDictionaryItemSearch={onDictionaryItemSearch}
                  filterPreviewHtml={filterPreviewHtml}
                />
              </Table.Td>
            </Table.Tr>
          </Table.Tbody>
        </Table>
      </Box>

      <Box className={styles.editSection}>
        <Title order={4} className={styles.editSectionHeader}>
          Naming
        </Title>
        <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td w="220" fw={600}>
                Name
              </Table.Td>
              <Table.Td>
                <Text>{value.name}</Text>
              </Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td w="220" fw={600}>Title Case Name</Table.Td>
              <Table.Td>
                <Box maw={420}>
                  <TextInput
                    maxLength={50}
                    value={value.titleCaseName}
                    onChange={(event) => onChange({ ...value, titleCaseName: event.currentTarget.value })}
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td fw={600}>Website Page Heading</Table.Td>
              <Table.Td>
                <Box maw={420}>
                  <TextInput
                    maxLength={50}
                    value={value.websitePageHeading}
                    onChange={(event) =>
                      onChange({ ...value, websitePageHeading: event.currentTarget.value })
                    }
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
          </Table.Tbody>
        </Table>
      </Box>

      <Box className={styles.editSection}>
        <Title order={4} className={styles.editSectionHeader}>
          Aliases
        </Title>
        <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td w="220" fw={600}>No aliases required</Table.Td>
              <Table.Td>
                <Checkbox
                  label='No aliases required'
                  checked={value.noAliasesRequired}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      noAliasesRequired: event.currentTarget.checked
                    })
                  }
                />
              </Table.Td>
            </Table.Tr>
            {!value.noAliasesRequired && (
              <>
                <Table.Tr>
                  <Table.Td fw={600}>Short Name</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.shortName}
                        onChange={(event) => onChange({ ...value, shortName: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w="220" fw={600}>Also known as</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.alsoKnownAs}
                        onChange={(event) => onChange({ ...value, alsoKnownAs: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td fw={600}>Plural</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.plural}
                        onChange={(event) => onChange({ ...value, plural: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w="220" fw={600}>Formerly</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.formerly}
                        onChange={(event) => onChange({ ...value, formerly: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td fw={600}>Full Name</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.fullName}
                        onChange={(event) => onChange({ ...value, fullName: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td fw={600}>Index Name</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.indexName}
                        onChange={(event) => onChange({ ...value, indexName: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
              </>
            )}
          </Table.Tbody>
        </Table>
      </Box>
    </Stack>
  );
}

function PreviewItemEditForm({
  value,
  onChange,
  onDictionaryItemSearch,
  filterPreviewHtml
}: {
  value: PreviewItemEditData;
  onChange: (next: PreviewItemEditData) => void;
  onDictionaryItemSearch: (request: FindSearchRequest) => Promise<FindSearchPage>;
  filterPreviewHtml: (html: string) => Promise<string>;
}): ReactElement {
  const configuration = previewEditFormConfiguration[value.previewType];
  const statusOptions: Array<PreviewItemEditData['status']> = ['Preparatory', 'Live', 'Retired'];
  const [draggedNationalCodeIndex, setDraggedNationalCodeIndex] = useState<number | null>(null);
  const [dragOverNationalCodeIndex, setDragOverNationalCodeIndex] = useState<number | null>(null);
  const [editingNationalCodeIndex, setEditingNationalCodeIndex] = useState<number | null>(null);
  const [editingNationalCode, setEditingNationalCode] = useState<PreviewNationalCodeEditData | null>(null);
  const [filteredNationalCodeDefinitions, setFilteredNationalCodeDefinitions] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;

    void Promise.all(
      value.nationalCodes.map(async (nationalCode) => {
        try {
          return [nationalCode.id, await filterPreviewHtml(nationalCode.definition)] as const;
        } catch (error) {
          console.error(`Failed to filter national code definition "${nationalCode.code}":`, error);
          return [nationalCode.id, nationalCode.definition] as const;
        }
      })
    ).then((filteredDefinitions) => {
      if (!cancelled) {
        setFilteredNationalCodeDefinitions(Object.fromEntries(filteredDefinitions));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [filterPreviewHtml, value.nationalCodes]);

  const updateNationalCodes = (nationalCodes: PreviewNationalCodeEditData[]) => {
    onChange({ ...value, nationalCodes });
  };

  const updateNationalCode = (index: number, changes: Partial<PreviewNationalCodeEditData>) => {
    updateNationalCodes(
      value.nationalCodes.map((nationalCode, nationalCodeIndex) =>
        nationalCodeIndex === index ? { ...nationalCode, ...changes } : nationalCode
      )
    );
  };

  const reorderNationalCodes = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) {
      return;
    }

    const nationalCodes = [...value.nationalCodes];
    const [movedCode] = nationalCodes.splice(fromIndex, 1);
    nationalCodes.splice(toIndex, 0, movedCode);
    updateNationalCodes(nationalCodes);
  };

  const handleNationalCodeDrop = (event: DragEvent<HTMLElement>, toIndex: number) => {
    event.preventDefault();
    if (draggedNationalCodeIndex !== null) {
      const destinationIndex = draggedNationalCodeIndex < toIndex ? toIndex - 1 : toIndex;
      reorderNationalCodes(draggedNationalCodeIndex, destinationIndex);
    }
    setDraggedNationalCodeIndex(null);
    setDragOverNationalCodeIndex(null);
  };

  const openNationalCodeEditor = (index: number | null) => {
    setEditingNationalCodeIndex(index);
    setEditingNationalCode(
      index === null
        ? { id: createNationalCodeId(), code: '', definition: '', isRetired: false }
        : { ...value.nationalCodes[index] }
    );
  };

  const closeNationalCodeEditor = () => {
    setEditingNationalCodeIndex(null);
    setEditingNationalCode(null);
  };

  const saveNationalCode = () => {
    if (!editingNationalCode) {
      return;
    }

    if (editingNationalCodeIndex === null) {
      updateNationalCodes([...value.nationalCodes, editingNationalCode]);
    } else {
      updateNationalCodes(
        value.nationalCodes.map((nationalCode, index) =>
          index === editingNationalCodeIndex ? editingNationalCode : nationalCode
        )
      );
    }

    closeNationalCodeEditor();
  };

  return (
    <Stack gap="md">
      <Text c="dimmed">
        {configuration.itemLabel} editing fields are prepared for this preview type and can be extended as the
        corresponding edit endpoint becomes available.
      </Text>

      <Box className={styles.editSection}>
        <Title order={4} className={styles.editSectionHeader}>
          Publication Status
        </Title>
        <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td w="220" fw={600}>Status</Table.Td>
              <Table.Td>
                <Box maw={280}>
                  <Select
                    data={statusOptions}
                    value={value.status}
                    allowDeselect={false}
                    onChange={(status) =>
                      status &&
                      onChange({
                        ...value,
                        status: status as PreviewItemEditData['status'],
                        retiredDate: status === 'Retired' ? value.retiredDate : ''
                      })
                    }
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
            {value.status === 'Retired' && (
              <Table.Tr>
                <Table.Td fw={600}>Retired Date</Table.Td>
                <Table.Td>
                  <Box maw={420}>
                    <TextInput
                      maxLength={50}
                      value={value.retiredDate}
                      onChange={(event) => onChange({ ...value, retiredDate: event.currentTarget.value })}
                    />
                  </Box>
                </Table.Td>
              </Table.Tr>
            )}
            <Table.Tr>
              <Table.Td fw={600}>Valid From</Table.Td>
              <Table.Td>
                <Box maw={420}>
                  <TextInput
                    maxLength={50}
                    value={value.validFrom}
                    onChange={(event) => onChange({ ...value, validFrom: event.currentTarget.value })}
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td fw={600}>Valid To</Table.Td>
              <Table.Td>
                <Box maw={420}>
                  <TextInput
                    maxLength={50}
                    value={value.validTo}
                    onChange={(event) => onChange({ ...value, validTo: event.currentTarget.value })}
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
          </Table.Tbody>
        </Table>
      </Box>

      <Box className={styles.editSection}>
        <Title order={4} className={styles.editSectionHeader}>
          Descriptions
        </Title>
        <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td w="220" fw={600}>Short Description</Table.Td>
              <Table.Td>
                <Stack gap="xs" maw={720}>
                  <Checkbox
                    label="Default short description"
                    checked={value.defaultShortDescription}
                    onChange={(event) =>
                      onChange({ ...value, defaultShortDescription: event.currentTarget.checked })
                    }
                  />
                  {value.defaultShortDescription ? (
                    <Text c="dimmed">
                      Default short description will be generated automatically when available.
                    </Text>
                  ) : (
                    <Box maw={720}>
                      <TextInput
                        maxLength={100}
                        value={value.shortDescription}
                        onChange={(event) => onChange({ ...value, shortDescription: event.currentTarget.value })}
                      />
                    </Box>
                  )}
                </Stack>
              </Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td w="220" fw={600}>{configuration.descriptionLabel}</Table.Td>
              <Table.Td>
                <HtmlEditor
                  value={value.description}
                  onChange={(description) => onChange({ ...value, description })}
                  onDictionaryItemSearch={onDictionaryItemSearch}
                  filterPreviewHtml={filterPreviewHtml}
                />
              </Table.Td>
            </Table.Tr>
          </Table.Tbody>
        </Table>
      </Box>

      {value.previewType === 'attribute' && (
        <Box className={styles.editSection}>
          <Title order={4} className={styles.editSectionHeader}>
            Datatype
          </Title>
          <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
            <Table.Tbody>
              <Table.Tr>
                <Table.Td w="220" fw={600}>Coded Item</Table.Td>
                <Table.Td>
                  <Checkbox
                    aria-label="Coded Item"
                    checked={value.codedItem}
                    onChange={(event) => onChange({ ...value, codedItem: event.currentTarget.checked })}
                  />
                </Table.Td>
              </Table.Tr>
              {value.codedItem && (
                <Table.Tr>
                  <Table.Td w="220" fw={600}>National Codes</Table.Td>
                  <Table.Td>
                    <Stack gap="xs">
                      <Table
                        withTableBorder
                        withColumnBorders
                        style={{ tableLayout: 'fixed' }}
                        verticalSpacing={0}
                      >
                        <Table.Thead>
                          <Table.Tr>
                            <Table.Th py={4} style={{ width: '5%' }} aria-label="Move" />
                            <Table.Th py={4} style={{ width: '10%' }}>Code</Table.Th>
                            <Table.Th py={4} style={{ width: '72%' }}>Definition</Table.Th>
                            <Table.Th py={4} style={{ width: '5%' }}>Retired</Table.Th>
                            <Table.Th py={4} style={{ width: '8%' }} aria-label="Actions" />
                          </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                          {value.nationalCodes.flatMap((nationalCode, index) => {
                            const row = (
                              <Table.Tr
                                key={nationalCode.id}
                                style={{
                                  opacity: draggedNationalCodeIndex === index ? 0.55 : 1,
                                  backgroundColor:
                                    draggedNationalCodeIndex === index
                                      ? 'var(--mantine-color-gray-1)'
                                      : undefined,
                                  transition: 'opacity 150ms ease, background-color 150ms ease'
                                }}
                                onDragOver={(event) => {
                                  event.preventDefault();
                                  setDragOverNationalCodeIndex(index);
                                }}
                                onDrop={(event) => handleNationalCodeDrop(event, index)}
                              >
                              <Table.Td py={2}>
                                <Button
                                  variant="subtle"
                                  size="compact-xs"
                                  aria-label={`Move code ${index + 1}`}
                                  title="Drag to move"
                                  draggable
                                  onDragStart={(event) => {
                                    event.dataTransfer.effectAllowed = 'move';
                                    setDraggedNationalCodeIndex(index);
                                  }}
                                  onDragEnd={() => {
                                    setDraggedNationalCodeIndex(null);
                                    setDragOverNationalCodeIndex(null);
                                  }}
                                >
                                  <IconGripVertical size={14} />
                                </Button>
                              </Table.Td>
                              <Table.Td py={2}>
                                <Text size="sm">{nationalCode.code || '—'}</Text>
                              </Table.Td>
                              <Table.Td py={2}>
                                <Text
                                  component="div"
                                  size="sm"
                                  lineClamp={1}
                                  dangerouslySetInnerHTML={{
                                    __html:
                                      filteredNationalCodeDefinitions[nationalCode.id] ??
                                      nationalCode.definition ??
                                      '—'
                                  }}
                                />
                              </Table.Td>
                              <Table.Td py={2}>
                                <Checkbox
                                  aria-label={`Retired code ${index + 1}`}
                                  checked={nationalCode.isRetired}
                                  readOnly
                                />
                              </Table.Td>
                              <Table.Td py={2}>
                                <Group gap={2} wrap="nowrap">
                                  <Button
                                    variant="subtle"
                                    size="compact-xs"
                                    aria-label={`Edit code ${index + 1}`}
                                    title="Edit code"
                                    onClick={() => openNationalCodeEditor(index)}
                                  >
                                    <IconEdit size={14} />
                                  </Button>
                                  <Button
                                    variant="subtle"
                                    color="red"
                                    size="compact-xs"
                                    aria-label={`Delete code ${index + 1}`}
                                    title="Delete code"
                                    onClick={() =>
                                      updateNationalCodes(
                                        value.nationalCodes.filter(
                                          (_, nationalCodeIndex) => nationalCodeIndex !== index
                                        )
                                      )
                                    }
                                  >
                                    <IconTrash size={14} />
                                  </Button>
                                </Group>
                              </Table.Td>
                              </Table.Tr>
                            );
                            const dropIndicator =
                              dragOverNationalCodeIndex === index &&
                              draggedNationalCodeIndex !== index ? (
                                <Table.Tr
                                  key={`${nationalCode.id}-drop-indicator`}
                                  onDragOver={(event) => {
                                    event.preventDefault();
                                    setDragOverNationalCodeIndex(index);
                                  }}
                                  onDrop={(event) => handleNationalCodeDrop(event, index)}
                                >
                                  <Table.Td colSpan={5} py={0} style={{ padding: 0, border: 0 }}>
                                    <Box
                                      h={3}
                                      style={{ backgroundColor: 'var(--mantine-color-blue-5)' }}
                                    />
                                  </Table.Td>
                                </Table.Tr>
                              ) : null;
                            return dropIndicator ? [dropIndicator, row] : [row];
                          })}
                          {draggedNationalCodeIndex !== null && (
                            <Table.Tr
                              key="national-code-bottom-drop-indicator"
                            >
                              <Table.Td colSpan={5} py={0} style={{ padding: 0, border: 0 }}>
                                <Box
                                  mt="xs"
                                  h={10}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    cursor: 'default'
                                  }}
                                  onDragOver={(event) => {
                                    event.preventDefault();
                                    setDragOverNationalCodeIndex(value.nationalCodes.length);
                                  }}
                                  onDrop={(event) =>
                                    handleNationalCodeDrop(event, value.nationalCodes.length)
                                  }
                                >
                                  <Box
                                    h={3}
                                    w="100%"
                                    style={{
                                      backgroundColor:
                                        dragOverNationalCodeIndex === value.nationalCodes.length
                                          ? 'var(--mantine-color-blue-5)'
                                          : 'var(--mantine-color-blue-2)'
                                    }}
                                  />
                                </Box>
                              </Table.Td>
                            </Table.Tr>
                          )}
                        </Table.Tbody>
                      </Table>
                      <Button
                        variant="light"
                        size="sm"
                        onClick={() => openNationalCodeEditor(null)}
                      >
                        Add new code
                      </Button>
                    </Stack>
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </Box>
      )}

      <Box className={styles.editSection}>
        <Title order={4} className={styles.editSectionHeader}>
          Naming
        </Title>
        <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td w="220" fw={600}>{configuration.nameLabel}</Table.Td>
              <Table.Td><Text>{value.name}</Text></Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td w="220" fw={600}>Title Case Name</Table.Td>
              <Table.Td>
                <Box maw={420}>
                  <TextInput
                    maxLength={50}
                    value={value.titleCaseName}
                    onChange={(event) => onChange({ ...value, titleCaseName: event.currentTarget.value })}
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
            <Table.Tr>
              <Table.Td fw={600}>Website Page Heading</Table.Td>
              <Table.Td>
                <Box maw={420}>
                  <TextInput
                    maxLength={50}
                    value={value.websitePageHeading}
                    onChange={(event) => onChange({ ...value, websitePageHeading: event.currentTarget.value })}
                  />
                </Box>
              </Table.Td>
            </Table.Tr>
          </Table.Tbody>
        </Table>
      </Box>

      <Box className={styles.editSection}>
        <Title order={4} className={styles.editSectionHeader}>
          Aliases
        </Title>
        <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
          <Table.Tbody>
            <Table.Tr>
              <Table.Td w="220" fw={600}>No aliases required</Table.Td>
              <Table.Td>
                <Checkbox
                  label="No aliases required"
                  checked={value.noAliasesRequired}
                  onChange={(event) => onChange({ ...value, noAliasesRequired: event.currentTarget.checked })}
                />
              </Table.Td>
            </Table.Tr>
            {!value.noAliasesRequired && (
              <>
                <Table.Tr>
                  <Table.Td fw={600}>Short Name</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.shortName}
                        onChange={(event) => onChange({ ...value, shortName: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w="220" fw={600}>Also known as</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.alsoKnownAs}
                        onChange={(event) => onChange({ ...value, alsoKnownAs: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td fw={600}>Plural</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.plural}
                        onChange={(event) => onChange({ ...value, plural: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w="220" fw={600}>Formerly</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.formerly}
                        onChange={(event) => onChange({ ...value, formerly: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td fw={600}>Full Name</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.fullName}
                        onChange={(event) => onChange({ ...value, fullName: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td fw={600}>Index Name</Table.Td>
                  <Table.Td>
                    <Box maw={420}>
                      <TextInput
                        maxLength={50}
                        value={value.indexName}
                        onChange={(event) => onChange({ ...value, indexName: event.currentTarget.value })}
                      />
                    </Box>
                  </Table.Td>
                </Table.Tr>
              </>
            )}
          </Table.Tbody>
        </Table>
      </Box>
      <Modal
        opened={editingNationalCode !== null}
        onClose={closeNationalCodeEditor}
        title={editingNationalCodeIndex === null ? 'Add National Code' : 'Edit National Code'}
        size="xl"
        centered
      >
        {editingNationalCode && (
          <Stack gap="md">
            <Table className={styles.editSectionTable} withTableBorder withColumnBorders>
              <Table.Tbody>
                <Table.Tr>
                  <Table.Td w="220" fw={600}>Code</Table.Td>
                  <Table.Td>
                    <TextInput
                      value={editingNationalCode.code}
                      onChange={(event) =>
                        setEditingNationalCode({ ...editingNationalCode, code: event.currentTarget.value })
                      }
                    />
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w="220" fw={600}>Definition</Table.Td>
                  <Table.Td>
                    <HtmlEditor
                      value={editingNationalCode.definition}
                      onChange={(definition) =>
                        setEditingNationalCode({ ...editingNationalCode, definition })
                      }
                      onDictionaryItemSearch={onDictionaryItemSearch}
                      filterPreviewHtml={filterPreviewHtml}
                    />
                  </Table.Td>
                </Table.Tr>
                <Table.Tr>
                  <Table.Td w="220" fw={600}>Is Retired</Table.Td>
                  <Table.Td>
                    <Checkbox
                      aria-label="Is Retired"
                      checked={editingNationalCode.isRetired}
                      onChange={(event) =>
                        setEditingNationalCode({
                          ...editingNationalCode,
                          isRetired: event.currentTarget.checked
                        })
                      }
                    />
                  </Table.Td>
                </Table.Tr>
              </Table.Tbody>
            </Table>
            <Group justify="flex-end">
              <Button variant="default" onClick={closeNationalCodeEditor}>Cancel</Button>
              <Button onClick={saveNationalCode}>Save</Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}

export function App(): ReactElement {
  const [openIdConnectProviders, setOpenIdConnectProviders] = useState<OpenIdConnectProvider[]>([]);
  const [sessionAuthenticated, setSessionAuthenticated] = useState<boolean | null>(null);
  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [branchesLoading, setBranchesLoading] = useState(true);
  const [branchesError, setBranchesError] = useState<string | null>(null);
  const [pageOptions, setPageOptions] = useState<PageOption[]>([]);
  const [editDialogOpened, setEditDialogOpened] = useState(false);
  const [editDialogTitle, setEditDialogTitle] = useState<ReactNode>('Edit page');
  const [businessDefinitionEditData, setBusinessDefinitionEditData] =
    useState<BusinessDefinitionEditData | null>(null);
  const [previewItemEditData, setPreviewItemEditData] = useState<PreviewItemEditData | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEYS.SELECTED_BRANCH_ID)
  );
  const navigate = useNavigate();

  useEffect(() => {
    if (window.location.pathname === ROUTES.AUTH_CALLBACK) {
      return;
    }

    let active = true;
    const initializeSession = async () => {
      try {
        const authenticated = await restoreUserSession(apiClient);
        if (!authenticated) {
          clearUserSession();
        }
        if (active) {
          setSessionAuthenticated(authenticated);
        }
      } catch (err) {
        console.error('Failed to initialize the current session:', err);
      }
    };

    void initializeSession();
    return () => {
      active = false;
    };
  }, []);

  const searchDictionaryItems = useCallback(
    async ({ prefix, offset, max }: FindSearchRequest): Promise<FindSearchPage> => {
      if (!selectedBranchId) {
        return { count: 0, items: [] };
      }

      const url = new URL(`${mauroBaseUrl}/api/nhsdd/${encodeURIComponent(selectedBranchId)}/allItems`);
      url.searchParams.set('max', String(max));
      url.searchParams.set('offset', String(offset));

      if (prefix && prefix.trim().length > 0) {
        url.searchParams.set('prefix', prefix.trim());
      }

      const response = await fetch(url.toString(), { credentials: 'include' });

      if (!response.ok) {
        throw new Error(`Request failed: ${response.status} ${response.statusText}`);
      }

      const data: unknown = await response.json();

      if (data && typeof data === 'object' && 'body' in data) {
        const wrapped = data as { body?: FindSearchPage };
        return wrapped.body ?? { count: 0, items: [] };
      }

      return data as FindSearchPage;
    },
    [selectedBranchId]
  );

  const filterPreviewHtml = useCallback(
    (html: string): Promise<string> => {
      if (!selectedBranchId) {
        return Promise.resolve(html);
      }

      return filterHtmlLinks(
        html,
        ({ paths }) => apiClient.getPreviewPaths(selectedBranchId, paths)
      );
    },
    [selectedBranchId]
  );

  useEffect(() => {
    // Load OpenID Connect providers
    const loadProviders = async () => {
      try {
        const providers = await apiClient.getOpenIdConnectProviders();
        setOpenIdConnectProviders(providers);
      } catch (err) {
        console.error('Failed to load OpenID Connect providers:', err);
      }
    };

    loadProviders();
  }, []);

  useEffect(() => {
    const loadBranches = async () => {
      try {
        const items = await apiClient.getBranches();
        setBranches(items);
      } catch {
        setBranches([]);
        setBranchesError('Could not load branches.');
      } finally {
        setBranchesLoading(false);
      }
    };

    loadBranches();
  }, []);

  const handleSignOut = async () => {
    clearUserSession();
    setSessionAuthenticated(false);
    localStorage.removeItem(STORAGE_KEYS.SELECTED_BRANCH_ID);
    setSelectedBranchId(null);
    setPageOptions([]);

    try {
      await apiClient.signOut();
    } catch (err) {
      console.error('Failed to sign out cleanly:', err);
    }

    navigate(ROUTES.HOME, { replace: true });
  };

  const handleSignIn = async (username: string, password: string) => {
    try {
      const result = await apiClient.signIn({ username, password });
      persistUserSession(result);
      setSessionAuthenticated(true);
      navigate(ROUTES.PREVIEW, { replace: true, state: { showInitialBranchPicker: true } });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : ERROR_MESSAGES.SIGN_IN_FAILED;
      throw new Error(errorMessage);
    }
  };

  const handleOpenIdConnect = async (provider: OpenIdConnectProvider) => {
    if (!provider.authorizationEndpoint) {
      throw new Error(`Unable to authenticate with ${provider.label} because of a missing endpoint.`);
    }

    localStorage.setItem(STORAGE_KEYS.OPENID_CONNECT_PROVIDER_ID, provider.id);

    const redirectUrl = getOpenIdConnectRedirectUri();
    const authUrl = new URL(provider.authorizationEndpoint);
    authUrl.searchParams.set('redirect_uri', redirectUrl);

    window.location.href = authUrl.toString();
  };

  useEffect(() => {
    const pathBranchMatch = location.pathname.match(PATTERNS.PREVIEW_BRANCH_PATH);
    const branchIdFromPath = pathBranchMatch?.[1] ?? null;

    if (branchIdFromPath) {
      setSelectedBranchId(branchIdFromPath);
      localStorage.setItem(STORAGE_KEYS.SELECTED_BRANCH_ID, branchIdFromPath);
    }
  }, [location.pathname]);

  const handleBranchChange = (branchId: string) => {
    setSelectedBranchId(branchId);
    localStorage.setItem(STORAGE_KEYS.SELECTED_BRANCH_ID, branchId);
    setPageOptions([]);

    navigate(`${ROUTES.PREVIEW}/${branchId}`);
  };

  const handlePageOptionsChange = useCallback((options: PageOption[]) => {
    setPageOptions(options);
  }, []);

  const handleEditBusinessDefinition = useCallback((data: BusinessDefinitionEditData) => {
    setEditDialogTitle(
      <span>
        Edit{' '}
        <span className={data.titleClassName || data.stereotypeForPreview} data-role='edit-dialog-item-name'>
          {data.name}
        </span>
      </span>
    );
    setBusinessDefinitionEditData(data);
    setPreviewItemEditData(null);
    setEditDialogOpened(true);
  }, []);

  const handleEditPreviewItem = useCallback((data: PreviewItemEditData) => {
    const configuration = previewEditFormConfiguration[data.previewType];
    setEditDialogTitle(
      <span>
        Edit <span data-role="edit-dialog-item-name">{configuration.itemLabel}</span>{' '}
        <span data-role="edit-dialog-item-name">{data.name}</span>
      </span>
    );
    setPreviewItemEditData(data);
    setBusinessDefinitionEditData(null);
    setEditDialogOpened(true);
  }, []);

  const handleSaveEditDialog = async () => {
    // Save wiring will be added once backend edit endpoint is available.
    setEditDialogOpened(false);
  };

  const handleImportDataSetFromTos = useCallback(
    async (data: ImportDataSetFromTosData) => {
      await apiClient.importDataSetFromTos({
        modelName: data.dataSetName,
        importFile: data.file,
        folderId: data.folderId,
        description: data.description
      });
      notifications.show({
        color: 'green',
        title: 'TOS Import',
        message: `Imported data set "${data.dataSetName}" into folder "${data.folder}".`
      });
    },
    []
  );

  const handleLoadStatistics = async (branchId: string) => {
    const stats = await apiClient.getBranchStatistics(branchId);

    return Object.entries(stats).map(([name, values]) => ({
      name,
      preparatory: values.Preparatory ?? 0,
      retired: values.Retired ?? 0,
      total: values.Total ?? 0
    }));
  };

  const handleLoadIntegrityChecks = async (branchId: string) => {
    const checks = await apiClient.getIntegrityChecks(branchId);

    return checks.map((check) => ({
      checkName: check.checkName,
      description: check.description,
      errors: (check.errors ?? []).map((error) => {
        const name = [error.name, error.component?.label, error.label, error.title].find(
          (value) => typeof value === 'string' && value.trim().length > 0
        ) as string | undefined;
        const catalogueItemId = [error.catalogueItemId, error.component?.id, error.id, error.itemId].find(
          (value) => typeof value === 'string' && value.trim().length > 0
        ) as string | undefined;
        const stereotype = error.stereotype ?? error.component?.domainType ?? error.domainType;

        return {
          name,
          stereotype,
          retired: error.retired ?? false,
          catalogueItemId,
          component: error.component
            ? {
                id: error.component.id,
                label: error.component.label,
                domainType: error.component.domainType,
                modelId: error.component.modelId,
                parentId: error.component.parentId
              }
            : undefined,
          details: Array.isArray(error.details) ? error.details : []
        };
      })
    }));
  };

  const handleRunChangePaperPreview = async (branchId: string, includeDataSets: boolean) => {
    return apiClient.getChangePaperPreview(branchId, includeDataSets);
  };

  const handleLoadAbout = async () => {
    const [status, modules] = await Promise.all([
      apiClient.getMauroStatus(),
      apiClient.getMauroModules()
    ]);
    const typedStatus = status as MauroStatus;
    const typedModules = modules as MauroModule[];
    return {
      mauroVersion: typedStatus['Mauro Data Mapper Version'] ?? 'Unknown',
      pluginVersion:
        typedModules.find((m) => m.name === API_CONFIG.MAURO_MODULE_NAME)?.version ?? 'Unknown'
    };
  };

  const showPublishNotification = (branchLabel: string, action: PublishMenuAction, success: boolean) => {
    if (!success) {
      notifications.show({
        color: 'red',
        title: NOTIFICATION_TITLES.GENERATION_FAILED,
        message: ERROR_MESSAGES.PUBLISH_FAILED.replace('{branch}', branchLabel)
      });
      return;
    }

    const titleMap: Record<PublishMenuAction, string> = {
      codeSystems: NOTIFICATION_TITLES.CODE_SYSTEMS_GENERATED,
      valueSets: NOTIFICATION_TITLES.VALUE_SETS_GENERATED,
      changePaper: NOTIFICATION_TITLES.CHANGE_PAPER_GENERATED,
      changePaperWithDataSet: NOTIFICATION_TITLES.CHANGE_PAPER_GENERATED,
      website: NOTIFICATION_TITLES.WEBSITE_GENERATED
    };

    const messageMap: Record<PublishMenuAction, string> = {
      codeSystems: NOTIFICATION_MESSAGES.CODE_SYSTEMS_GENERATED(branchLabel),
      valueSets: NOTIFICATION_MESSAGES.VALUE_SETS_GENERATED(branchLabel),
      changePaper: NOTIFICATION_MESSAGES.CHANGE_PAPER_GENERATED(branchLabel),
      changePaperWithDataSet: NOTIFICATION_MESSAGES.CHANGE_PAPER_WITH_DATASET_GENERATED(branchLabel),
      website: NOTIFICATION_MESSAGES.WEBSITE_GENERATED(branchLabel)
    };

    notifications.show({
      color: 'green',
      title: titleMap[action],
      message: messageMap[action]
    });
  };

  const handleGeneratePublish = async (branchId: string, action: PublishMenuAction) => {
    const found = branches.find((branch) => branch.id === branchId);
    const branchLabel = found ? getBranchLabel(found) : branchId;

    try {
      let artifact;

      switch (action) {
        case 'codeSystems':
          artifact = await apiClient.generateCodeSystems(branchId);
          break;
        case 'valueSets':
          artifact = await apiClient.generateValueSets(branchId);
          break;
        case 'changePaper':
          artifact = await apiClient.generateChangePaper(branchId, false);
          break;
        case 'changePaperWithDataSet':
          artifact = await apiClient.generateChangePaper(branchId, true);
          break;
        case 'website':
          artifact = await apiClient.generateWebsite(branchId);
          break;
        default:
          throw new Error(`Unknown publish action: ${action}`);
      }

      saveAs(artifact.blob, artifact.filename);
      showPublishNotification(branchLabel, action, true);
    } catch {
      showPublishNotification(branchLabel, action, false);
      throw new Error('Publish action failed');
    }
  };

  return (
    <BranchesContext.Provider value={{ branches, loading: branchesLoading, error: branchesError }}>
    <>
    <AppLayout
      appTitle="Data Dictionary Orchestrator"
      version={appVersion}
      links={[]}
      pageOptions={pageOptions}
      branchOptions={branches.map(getBranchPickerOption)}
      selectedBranchId={selectedBranchId}
      selectedBranchFinalised={isFinalisedBranch(branches.find((branch) => branch.id === selectedBranchId))}
      onBranchChange={handleBranchChange}
      onLoadStatistics={handleLoadStatistics}
      onLoadIntegrityChecks={handleLoadIntegrityChecks}
      onRunChangePaperPreview={handleRunChangePaperPreview}
      onGeneratePublish={handleGeneratePublish}
      onLoadAbout={handleLoadAbout}
      signInHref={mauroBaseUrl}
      onSignIn={handleSignIn}
      onSignOut={handleSignOut}
      sessionAuthenticated={sessionAuthenticated}
      onOpenIdConnect={handleOpenIdConnect}
      openIdConnectProviders={openIdConnectProviders}
      mauroBaseUrl={mauroBaseUrl}
    >
      <Routes>
        <Route path={ROUTES.AUTH_CALLBACK} element={<OpenIdConnectCallbackPage />} />
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path={ROUTES.PREVIEW} element={<PreviewDefaultPage />} />
        <Route path={`${ROUTES.PREVIEW}/:branch`} element={<PreviewHomePage />} />
        <Route path={`${ROUTES.PREVIEW}/:branch/:index`} element={<PreviewIndexPage />} />
        <Route
          path={`${ROUTES.PREVIEW}/:branch/:index/:id`}
          element={
            <PreviewDetailPage
              onPageOptionsChange={handlePageOptionsChange}
              onEditBusinessDefinition={handleEditBusinessDefinition}
              onEditPreviewItem={handleEditPreviewItem}
              onImportDataSetFromTos={handleImportDataSetFromTos}
              onDictionaryItemSearch={searchDictionaryItems}
            />
          }
        />
        <Route path={ROUTES.NOT_AUTHORIZED} element={<ErrorStatePage variant="not-authorized" />} />
        <Route path={ROUTES.NOT_FOUND} element={<ErrorStatePage variant="not-found" />} />
        <Route path={ROUTES.NOT_IMPLEMENTED} element={<ErrorStatePage variant="not-implemented" />} />
        <Route path={ROUTES.SERVER_ERROR} element={<ErrorStatePage variant="server-error" />} />
        <Route path="*" element={<ErrorStatePage variant="not-found" />} />
      </Routes>
    </AppLayout>
      <PageDialog
        opened={editDialogOpened}
        title={editDialogTitle}
        onClose={() => setEditDialogOpened(false)}
        onSave={handleSaveEditDialog}
      >
        {businessDefinitionEditData ? (
          <BusinessDefinitionEditForm
            value={businessDefinitionEditData}
            onChange={setBusinessDefinitionEditData}
            onDictionaryItemSearch={searchDictionaryItems}
            filterPreviewHtml={filterPreviewHtml}
          />
        ) : previewItemEditData ? (
          <PreviewItemEditForm
            value={previewItemEditData}
            onChange={setPreviewItemEditData}
            onDictionaryItemSearch={searchDictionaryItems}
            filterPreviewHtml={filterPreviewHtml}
          />
        ) : (
          <Text c="dimmed">No preview item selected for editing.</Text>
        )}
      </PageDialog>
    </>
    </BranchesContext.Provider>
  );
}

export default App;
