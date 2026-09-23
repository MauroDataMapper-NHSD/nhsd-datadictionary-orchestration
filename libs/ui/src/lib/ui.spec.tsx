import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

import { AppLayout, BranchPicker, FeaturePage } from './ui';
import { HtmlEditor } from './html-editor';
import { filterHtmlLinks } from './html-link-filter';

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
        async ({ path }) => ({
          path: `/preview/branch-a/supportingInformation/item-123?path=${encodeURIComponent(path)}`,
          stereotype: 'supportingInformation'
        })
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
    const filteredHtml = await filterHtmlLinks(
      '<p><a href="te:Unavailable">Unavailable</a><a href="tm:Available">Available</a></p>',
      async ({ path }) => {
        if (path === 'te:Unavailable') {
          throw new Error('Not found');
        }
        return {
          path: '/preview/branch-a/supportingInformation/item-123',
          stereotype: 'supportingInformation'
        };
      },
    );

    expect(filteredHtml).toContain('href="te:Unavailable"');
    expect(filteredHtml).toContain('href="/preview/branch-a/supportingInformation/item-123"');
    expect(filteredHtml).toContain('class="supportingInformation"');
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
});
