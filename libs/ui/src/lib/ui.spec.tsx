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
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

import { AppLayout, BranchPicker, FeaturePage } from './ui';
import { HtmlEditor } from './html-editor';
import { filterHtmlLinks } from './html-link-filter';
import { ImportDataSetFromTosDialog } from './import-data-set-from-tos-dialog';

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: () => ({
    matches: false,
    media: '',
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false
  })
});

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(globalThis, 'ResizeObserver', {
  writable: true,
  value: ResizeObserverMock
});

describe('Ui', () => {
  it('should render successfully', () => {
    const { baseElement } = render(
      <MantineProvider>
        <FeaturePage title="Branches" description="Branch management overview" />
      </MantineProvider>
    );
    expect(baseElement).toBeTruthy();
  });

  it('should show icons for branch and finalised version options', () => {
    render(
      <MantineProvider>
        <BranchPicker
          label='Current branch'
          value='release-2026'
          options={[
            { value: 'release-2026', label: '2026.1', icon: 'version' },
            { value: 'feature-branch', label: 'feature/preview-icons', icon: 'branch' }
          ]}
          onChange={() => undefined}
        />
      </MantineProvider>
    );

    expect(screen.getByTestId('branch-picker-selected-icon-version')).toBeTruthy();

    fireEvent.click(screen.getAllByLabelText('Current branch')[0]);

    expect(screen.getAllByTestId('branch-picker-option-icon-version')).toHaveLength(1);
    expect(screen.getAllByTestId('branch-picker-option-icon-branch')).toHaveLength(1);
  });

  it('should group branch options before finalised releases', () => {
    render(
      <MantineProvider>
        <BranchPicker
          label='Current branch'
          options={[
            { value: 'release-2026', label: '2026.1', icon: 'version' },
            { value: 'feature-zeta', label: 'zeta', icon: 'branch' },
            { value: 'feature-alpha', label: 'alpha', icon: 'branch' }
          ]}
          onChange={() => undefined}
        />
      </MantineProvider>
    );

    fireEvent.click(screen.getAllByLabelText('Current branch')[0]);

    const dropdownText = screen.getByRole('listbox').textContent ?? '';
    expect(dropdownText.indexOf('In-progress branches')).toBeLessThan(dropdownText.indexOf('Finalised releases'));
    expect(dropdownText.indexOf('alpha')).toBeLessThan(dropdownText.indexOf('zeta'));
    expect(dropdownText.indexOf('zeta')).toBeLessThan(dropdownText.indexOf('2026.1'));
  });

  it('should hide page options for a finalised branch', async () => {
    localStorage.setItem('token', 'test-token');

    render(
      <MemoryRouter>
        <MantineProvider>
          <AppLayout
            appTitle="Data Dictionary"
            version="test"
            links={[]}
            pageOptions={[{ label: 'Edit this page...', onClick: () => undefined }]}
            branchOptions={[{ value: 'release-2026', label: '2026.1', icon: 'version' }]}
            selectedBranchId="release-2026"
            selectedBranchFinalised
            onBranchChange={() => undefined}
          >
            <div />
          </AppLayout>
        </MantineProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Page options...' })).toBeNull();
    });

    localStorage.clear();
  });

  it('should filter custom URI links in the visual editor preview', async () => {
    const onChange = vi.fn();
    const sourceHtml =
      '<p><a href="te:NHS Business Definitions|tm:Care Personnel">Care Personnel</a></p>';
    const filterPreviewHtml = (html: string) =>
      filterHtmlLinks(
        html,
        async ({ paths }) =>
          paths.map((originalPath) => ({
            originalPath,
            path: `/preview/branch-a/supportingInformation/item-123?path=${encodeURIComponent(originalPath)}`,
            stereotype: 'supportingInformation'
          }))
      );

    render(
      <MantineProvider>
        <HtmlEditor value={sourceHtml} onChange={onChange} filterPreviewHtml={filterPreviewHtml} />
      </MantineProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Care Personnel' }).getAttribute('href')).toBe(
        '/preview/branch-a/supportingInformation/item-123?path=te%3ANHS%20Business%20Definitions%7Ctm%3ACare%20Personnel'
      );
    });
  });

  it('should preserve successful link rewrites when another link cannot be resolved', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const resolvePaths = vi.fn(async ({ paths }: { paths: string[] }) =>
      paths
        .filter((path) => path === 'tm:Available')
        .map((originalPath) => ({
          originalPath,
          path: '/preview/branch-a/supportingInformation/item-123',
          stereotype: 'supportingInformation'
        }))
    );
    const filteredHtml = await filterHtmlLinks(
      '<p><a href="te:Unavailable">Unavailable</a><a href="tm:Available">Available</a></p>',
      resolvePaths
    );

    expect(filteredHtml).toContain('href="te:Unavailable"');
    expect(filteredHtml).toContain('href="/preview/branch-a/supportingInformation/item-123"');
    expect(filteredHtml).toContain('class="supportingInformation"');
    expect(resolvePaths).toHaveBeenCalledTimes(1);
    expect(resolvePaths).toHaveBeenCalledWith({ paths: ['te:Unavailable', 'tm:Available'] });
    consoleError.mockRestore();
  });

  it.each(['te:Supporting Information|tm:18 Weeks', 'xy:Some Other Item'])(
    'should reuse the find dialog and insert a custom URI link for %s',
    async (mauroPath) => {
      const onChange = vi.fn();
      const onSearch = vi.fn().mockResolvedValue({
        count: 1,
        items: [
          {
            name: 'Example Item',
            stereotype: 'businessDefinition',
            catalogueItemId: 'abc-123',
            mauroPath
          }
        ]
      });

      render(
        <MantineProvider>
          <HtmlEditor
            value='<p>Test</p>'
            onChange={onChange}
            onDictionaryItemSearch={onSearch}
          />
        </MantineProvider>
      );

      fireEvent.click(screen.getByLabelText('Insert Link to Dictionary Item'));

      await waitFor(() => {
        expect(onSearch).toHaveBeenCalled();
      });

      fireEvent.click(await screen.findByRole('button', { name: 'Example Item' }));

      await waitFor(() => {
        expect(onChange).toHaveBeenCalledWith(
          `<p><a target="_blank" rel="noopener noreferrer nofollow" class="businessDefinition" href="${mauroPath}">Example Item</a>Test</p>`
        );
      });
    }
  );

  describe('ImportDataSetFromTosDialog', () => {
    it('should render the form with folder set to current folder and submit button disabled', () => {
      render(
        <MantineProvider>
          <ImportDataSetFromTosDialog
            opened={true}
            onClose={() => undefined}
            currentFolderId="folder-current"
            currentFolder="Admitted Patient Care"
            folderOptions={[
              { id: 'folder-current', name: 'Admitted Patient Care' },
              { id: 'folder-emergency', name: 'Emergency Care' },
              { id: 'folder-mental-health', name: 'Mental Health' }
            ]}
          />
        </MantineProvider>
      );

      expect(screen.getByText('Import a new Data Set from TOS')).toBeTruthy();
      expect(screen.getByText('Import Parameters')).toBeTruthy();
      expect(
        (screen.getByLabelText(/^Folder/i, { selector: 'input' }) as HTMLInputElement).value
      ).toBe('Admitted Patient Care');
      expect(
        (screen.getByLabelText(/^Data Set Name/i, { selector: 'input' }) as HTMLInputElement).value
      ).toBe('');
      expect(screen.getByText('Description')).toBeTruthy();
      expect(screen.getByLabelText(/^TOS Upload/i)).toBeTruthy();

      const submitButton = screen.getByRole('button', { name: 'Submit' }) as HTMLButtonElement;
      expect(submitButton.disabled).toBe(true);
    });

    it('should only enable the submit button when all three options are complete', async () => {
      const onSubmit = vi.fn();
      const onClose = vi.fn();

      render(
        <MantineProvider>
          <ImportDataSetFromTosDialog
            opened={true}
            onClose={onClose}
            currentFolderId="folder-current"
            currentFolder="Admitted Patient Care"
            folderOptions={[
              { id: 'folder-current', name: 'Admitted Patient Care' },
              { id: 'folder-emergency', name: 'Emergency Care' }
            ]}
            onSubmit={onSubmit}
          />
        </MantineProvider>
      );

      const submitButton = screen.getByRole('button', { name: 'Submit' }) as HTMLButtonElement;
      const nameInput = screen.getByLabelText(/^Data Set Name/i, { selector: 'input' });
      const uploadInput = document.querySelector('input[type="file"]') as HTMLInputElement;

      expect(submitButton.disabled).toBe(true);

      // Enter data set name only
      fireEvent.change(nameInput, { target: { value: 'CDS V6-2-3' } });
      expect(submitButton.disabled).toBe(true);

      // Upload file as well -> now all 3 are complete
      const testFile = new File(['<tos/>'], 'tos-test.xml', { type: 'text/xml' });
      fireEvent.change(uploadInput, { target: { files: [testFile] } });

      expect(submitButton.disabled).toBe(false);

      // Clear name -> disables again
      fireEvent.change(nameInput, { target: { value: '' } });
      expect(submitButton.disabled).toBe(true);

      // Re-enter name and submit
      fireEvent.change(nameInput, { target: { value: 'CDS V6-2-3' } });
      expect(submitButton.disabled).toBe(false);

      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith({
          folder: 'Admitted Patient Care',
          folderId: 'folder-current',
          dataSetName: 'CDS V6-2-3',
          description: '',
          file: testFile
        });
        expect(onClose).toHaveBeenCalled();
      });
    });

    it('should call onClose when cancel is clicked', () => {
      const onClose = vi.fn();

      render(
        <MantineProvider>
          <ImportDataSetFromTosDialog
            opened={true}
            onClose={onClose}
            currentFolderId="folder-current"
            currentFolder="Admitted Patient Care"
          />
        </MantineProvider>
      );

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(onClose).toHaveBeenCalled();
    });

    it('should use the HTML editor dictionary link tooling for the description', async () => {
      const onSearch = vi.fn().mockResolvedValue({
        count: 1,
        items: [
          {
            name: 'Example Item',
            stereotype: 'businessDefinition',
            catalogueItemId: 'abc-123',
            mauroPath: 'te:Business Definitions|tm:Example Item'
          }
        ]
      });
      const onSubmit = vi.fn();
      const file = new File(['<tos/>'], 'tos.xml', { type: 'text/xml' });

      render(
        <MantineProvider>
          <ImportDataSetFromTosDialog
            opened={true}
            onClose={() => undefined}
            currentFolderId='folder-current'
            currentFolder='Admitted Patient Care'
            onDictionaryItemSearch={onSearch}
            onSubmit={onSubmit}
          />
        </MantineProvider>
      );

      fireEvent.click(screen.getByLabelText('Insert Link to Dictionary Item'));
      await waitFor(() => expect(onSearch).toHaveBeenCalled());
      fireEvent.click(await screen.findByRole('button', { name: 'Example Item' }));

      fireEvent.change(screen.getByLabelText(/^Data Set Name/i, { selector: 'input' }), {
        target: { value: 'CDS V6-2-3' }
      });
      fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, {
        target: { files: [file] }
      });
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

      await waitFor(() =>
        expect(onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            description: expect.stringContaining('Example Item'),
            file
          })
        )
      );
    });

    it('should show an import failure and keep the dialog open', async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error('Import rejected'));
      const onClose = vi.fn();

      render(
        <MantineProvider>
          <ImportDataSetFromTosDialog
            opened={true}
            onClose={onClose}
            currentFolderId='folder-current'
            currentFolder='Admitted Patient Care'
            onSubmit={onSubmit}
          />
        </MantineProvider>
      );

      fireEvent.change(screen.getByLabelText(/^Data Set Name/i, { selector: 'input' }), {
        target: { value: 'CDS V6-2-3' }
      });
      fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, {
        target: {
          files: [new File(['<tos/>'], 'tos-test.xml', { type: 'text/xml' })]
        }
      });
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

      expect((await screen.findByRole('alert')).textContent).toBe('Import rejected');
      expect(onClose).not.toHaveBeenCalled();
    });
  });
});
