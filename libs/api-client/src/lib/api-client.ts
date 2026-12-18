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
import type { PreviewIndexItem } from './preview-index-item';

export type ApiClientConfig = {
  baseUrl: string;
};

export type BranchSummary = {
  id: string;
  name: string;
  branchName?: string;
  modelVersionTag?: string;
  modelVersion?: string;
  modelVersionFinalised?: boolean;
  createdBy?: string;
};

export type ChangeSummary = {
  id: string;
  branchName: string;
  status: string;
};

export type PreviewSummary = {
  id: string;
  title: string;
  lastPublishedAt?: string;
};

export interface StatisticsItem {
  Preparatory?: number;
  Retired?: number;
  Total?: number;
}

export type BranchStatistics = Record<string, StatisticsItem>;

export type IntegrityCheckComponent = {
  type?: string;
  id: string;
  label: string;
  domainType?: string;
  parentId?: string;
  modelId?: string;
};

export type IntegrityIssue = {
  name?: string;
  label?: string;
  title?: string;
  id?: string;
  itemId?: string;
  stereotype?: string;
  domainType?: string;
  retired?: boolean;
  catalogueItemId?: string;
  component?: IntegrityCheckComponent;
  details?: string[];
};

export type IntegrityCheck = {
  checkName: string;
  description: string;
  errors: IntegrityIssue[];
};

export type ChangePaperPreviewItem = {
  name: string;
  summary: string;
  detail: string;
};

export type ChangePaperPreviewStereotype = {
  name: string;
  changes: ChangePaperPreviewItem[];
};

export type ChangePaperPreview = {
  background?: {
    reference?: string;
    type?: string;
    versionNo?: string;
    subject?: string;
    effectiveDate?: string;
    reasonForChange?: string;
    publicationDate?: string;
    background?: string;
    sponsor?: string;
    contactDetails?: string;
  };
  stereotypes: ChangePaperPreviewStereotype[];
};

export type PreviewDetail = {
  name: string;
  description?: string;
  stereotype?: string;
  [key: string]: unknown;
  htmlStructure?: string;
};

export type PreviewPath = {
  originalPath: string;
  path: string;
  stereotype: string;
};

export type ImportDataSetFromTosPayload = {
  modelName: string;
  importFile: File;
  folderId: string;
  description?: string;
};

export type PreviewReference = {
  catalogueId?: string;
  name?: string;
  stereotype?: string;
  description?: string;
};

export type PreviewLinkItem = {
  catalogueId: string;
  name: string;
  stereotype: string;
  retired?: boolean;
  key?: string;
  relationship?: string;
};

export type ChangeLogEntry = {
  reference?: string;
  referenceUrl?: string;
  description?: string;
  implementationDate?: string;
};

export type ChangeLog = {
  headerText?: string;
  footerText?: string;
  entries?: ChangeLogEntry[];
};

export interface PreviewCodeReference {
  code: string;
  description: string;
  isRetired?: boolean;
}

export type GeneratedArtifact = {
  blob: Blob;
  filename: string;
};

export type MauroModule = {
  name: string;
  version: string;
};

export type MauroStatus = {
  [key: string]: string;
};

export type SignInPayload = {
  username: string;
  password: string;
};

export interface OpenIdConnectLoginPayload {
  openidConnectProviderId: string;
  state: string;
  sessionState: string;
  code: string;
  redirectUrl: string;
}

export type SignInRequestPayload = SignInPayload | OpenIdConnectLoginPayload;

export type SignInResult = {
  id: string;
  token?: string;
  emailAddress: string;
  firstName: string;
  lastName: string;
  pending?: boolean;
  disabled?: boolean;
  createdBy?: string;
  userRole?: string;
  needsToResetPassword?: boolean;
};

export type CurrentUser = {
  id?: string;
  emailAddress?: string;
  firstName?: string;
  lastName?: string;
  needsToResetPassword?: boolean;
  groups?: Array<{ name?: string }>;
};

export type SessionAuthenticationStatus = {
  authenticatedSession?: boolean;
};

export type PublicOpenIdConnectProvider = {
  id: string;
  label: string;
  imageUrl?: string;
  authorizationEndpoint?: string;
};

const parseBody = <T>(data: unknown): T => {
  if (data && typeof data === 'object' && 'body' in data) {
    return (data as { body: T }).body;
  }

  return data as T;
};

const asJson = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as unknown;
  return parseBody<T>(data);
};

const withSession = (init?: RequestInit): RequestInit => ({
  ...init,
  credentials: 'include'
});

const inFlightJsonRequests = new Map<string, Promise<unknown>>();

const fetchJsonDedup = async <T>(url: string): Promise<T> => {
  const existing = inFlightJsonRequests.get(url);
  if (existing) {
    return existing as Promise<T>;
  }

  const request = fetch(url, withSession())
    .then((response) => asJson<T>(response))
    .finally(() => {
      inFlightJsonRequests.delete(url);
    });

  inFlightJsonRequests.set(url, request as Promise<unknown>);
  return request;
};

const asArtifact = async (response: Response, defaultFilename: string): Promise<GeneratedArtifact> => {
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  const disposition = response.headers.get('content-disposition') ?? '';
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
  const filename = filenameMatch?.[1] ?? defaultFilename;

  return {
    blob: await response.blob(),
    filename
  };
};

export class OrchestrationApiClient {
  constructor(private readonly config: ApiClientConfig) {}

  async getBranches(): Promise<BranchSummary[]> {
    return fetchJsonDedup<BranchSummary[]>(`${this.config.baseUrl}/api/nhsdd/branches`);
  }

  async getBranchStatistics(branchId: string): Promise<BranchStatistics> {
    const response = await fetch(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/statistics`,
      withSession()
    );
    return asJson<BranchStatistics>(response);
  }

  async getIntegrityChecks(branchId: string): Promise<IntegrityCheck[]> {
    const response = await fetch(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/integrityChecks`,
      withSession()
    );
    return asJson<IntegrityCheck[]>(response);
  }

  async getChanges(): Promise<ChangeSummary[]> {
    const response = await fetch(`${this.config.baseUrl}/api/changes`, withSession());
    return asJson<ChangeSummary[]>(response);
  }

  async getChangePaperPreview(branchId: string, includeDataSets: boolean): Promise<ChangePaperPreview> {
    const searchParams = new URLSearchParams({ includeDataSets: String(includeDataSets) });
    const response = await fetch(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/preview/changePaper?${searchParams.toString()}`,
      withSession()
    );
    return asJson<ChangePaperPreview>(response);
  }

  async getPreviews(): Promise<PreviewSummary[]> {
    const response = await fetch(`${this.config.baseUrl}/api/preview`, withSession());
    return asJson<PreviewSummary[]>(response);
  }

  async getPreviewIndex(branchId: string, index: string): Promise<PreviewIndexItem[]> {
    return fetchJsonDedup<PreviewIndexItem[]>(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/preview/${encodeURIComponent(index)}`
    );
  }

  async getPreviewDetail(branchId: string, index: string, id: string): Promise<PreviewDetail> {
    if (!id || id === 'undefined') {
      throw new Error('Invalid preview detail ID');
    }

    return fetchJsonDedup<PreviewDetail>(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/preview/${encodeURIComponent(index)}/${encodeURIComponent(id)}`
    );
  }

  async getPreviewPaths(dictionaryId: string, paths: readonly string[]): Promise<PreviewPath[]> {
    if (!dictionaryId || paths.length === 0 || paths.some((path) => !path)) {
      throw new Error('Invalid preview path request');
    }

    const searchParams = new URLSearchParams();
    paths.forEach((path) => searchParams.append('path', path));
    const url =
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(dictionaryId)}/previewPath` +
      `?${searchParams.toString()}`;
    return fetchJsonDedup<PreviewPath[]>(url);
  }

  async importDataSetFromTos(payload: ImportDataSetFromTosPayload): Promise<void> {
    if (!payload.modelName.trim() || !payload.folderId.trim() || !payload.importFile) {
      throw new Error('Invalid TOS data set import request');
    }

    const formData = new FormData();
    formData.append('modelName', payload.modelName);
    formData.append('importFile', payload.importFile);
    formData.append('folderId', payload.folderId);
    if (payload.description !== undefined) {
      formData.append('description', payload.description);
    }

    const response = await fetch(
      `${this.config.baseUrl}/api/dataModels/import/uk.nhs.datadictionary.importer/DataSetTOSImporter/1.0.0`,
      withSession({
        method: 'POST',
        body: formData
      })
    );

    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`);
    }
  }

  async getPreviewReferences(branchId: string, index: string, id: string): Promise<PreviewReference[]> {
    if (!id || id === 'undefined') {
      throw new Error('Invalid preview reference ID');
    }

    return fetchJsonDedup<PreviewReference[]>(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/preview/${encodeURIComponent(index)}/${encodeURIComponent(id)}/whereUsed`
    );
  }

  async generateCodeSystems(branchId: string): Promise<GeneratedArtifact> {
    const response = await fetch(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/publish/codeSystems`,
      withSession()
    );
    return asArtifact(response, 'codesystems.zip');
  }

  async generateValueSets(branchId: string): Promise<GeneratedArtifact> {
    const response = await fetch(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/publish/valueSets`,
      withSession()
    );
    return asArtifact(response, 'valuesets.zip');
  }

  async generateChangePaper(branchId: string, includeDataSets = false): Promise<GeneratedArtifact> {
    const url = new URL(`${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/publish/changePaper`);
    if (includeDataSets) {
      url.searchParams.set('dataSets', 'true');
    }
    const response = await fetch(url.toString(), withSession());
    return asArtifact(response, includeDataSets ? 'change-paper-with-datasets.zip' : 'change-paper.zip');
  }

  async generateWebsite(branchId: string): Promise<GeneratedArtifact> {
    const response = await fetch(
      `${this.config.baseUrl}/api/nhsdd/${encodeURIComponent(branchId)}/publish/website`,
      withSession()
    );
    return asArtifact(response, 'website.zip');
  }

  async getMauroStatus(): Promise<MauroStatus> {
    const response = await fetch(`${this.config.baseUrl}/api/admin/status`, withSession());
    return asJson<MauroStatus>(response);
  }

  async getMauroModules(): Promise<MauroModule[]> {
    const response = await fetch(`${this.config.baseUrl}/api/admin/modules`, withSession());
    return asJson<MauroModule[]>(response);
  }

  async isAuthenticated(): Promise<boolean> {
    const response = await fetch(`${this.config.baseUrl}/api/session/isAuthenticated`, withSession());
    if (response.status === 401) {
      return false;
    }

    const status = await asJson<SessionAuthenticationStatus>(response);
    return status.authenticatedSession === true;
  }

  async getCurrentUser(): Promise<SignInResult> {
    const response = await fetch(`${this.config.baseUrl}/api/catalogueUsers/currentUser`, withSession());
    const currentUser = await asJson<CurrentUser>(response);
    if (!currentUser.id) {
      throw new Error('Authenticated session did not include a user ID.');
    }

    return {
      id: currentUser.id,
      emailAddress: currentUser.emailAddress ?? '',
      firstName: currentUser.firstName ?? '',
      lastName: currentUser.lastName ?? '',
      userRole: currentUser.groups?.find((group) => group.name?.trim())?.name,
      needsToResetPassword: currentUser.needsToResetPassword
    };
  }

  async signIn(payload: SignInRequestPayload): Promise<SignInResult> {
    const response = await fetch(`${this.config.baseUrl}/api/authentication/login`, {
      ...withSession(),
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    return asJson<SignInResult>(response);
  }

  async signOut(): Promise<void> {
    const response = await fetch(`${this.config.baseUrl}/api/authentication/logout`, {
      ...withSession(),
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`);
    }
  }

  async getOpenIdConnectProviders(): Promise<PublicOpenIdConnectProvider[]> {
    try {
      const response = await fetch(`${this.config.baseUrl}/api/openidConnectProviders`, {
        ...withSession()
      });
      if (!response.ok) {
        return [];
      }
      const data = await response.json() as unknown;
      return parseBody<PublicOpenIdConnectProvider[]>(data) || [];
    } catch {
      // Silently fail if OpenID Connect is not available
      return [];
    }
  }
}

export const createOrchestrationApiClient = (baseUrl: string) => {
  return new OrchestrationApiClient({ baseUrl });
};
