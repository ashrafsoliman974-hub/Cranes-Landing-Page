const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  iconLink?: string;
  thumbnailLink?: string;
  webViewLink?: string;
  webContentLink?: string;
  parents?: string[];
  trashed?: boolean;
}

export interface DriveQuotaInfo {
  user?: {
    displayName?: string;
    emailAddress?: string;
    photoLink?: string;
  };
  storageQuota?: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export type DriveMimeFilter = 'all' | 'folders' | 'images' | 'pdf' | 'docs' | 'sheets';

export class DriveApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

async function handleDriveResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Google Drive request failed (${res.status})`;
    try {
      const payload = (await res.json()) as { error?: { message?: string } };
      if (payload?.error?.message) {
        detail = payload.error.message;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new DriveApiError(detail, res.status);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

function escapeQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function getDriveAbout(accessToken: string): Promise<DriveQuotaInfo> {
  const url = `${DRIVE_API_BASE}/about?fields=user(displayName,emailAddress,photoLink),storageQuota(limit,usage,usageInDrive,usageInDriveTrash)`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return handleDriveResponse<DriveQuotaInfo>(res);
}

export interface ListDriveFilesParams {
  folderId?: string;
  search?: string;
  mimeFilter?: DriveMimeFilter;
  pageToken?: string;
  pageSize?: number;
}

export interface ListDriveFilesResult {
  files: DriveFileItem[];
  nextPageToken?: string;
}

export async function listDriveFiles(
  accessToken: string,
  params: ListDriveFilesParams = {}
): Promise<ListDriveFilesResult> {
  const {
    folderId = 'root',
    search = '',
    mimeFilter = 'all',
    pageToken,
    pageSize = 40,
  } = params;

  const clauses: string[] = ['trashed = false'];
  const trimmedSearch = search.trim();

  if (trimmedSearch) {
    clauses.push(`name contains '${escapeQueryValue(trimmedSearch)}'`);
  } else {
    clauses.push(`'${escapeQueryValue(folderId)}' in parents`);
  }

  switch (mimeFilter) {
    case 'folders':
      clauses.push(`mimeType = '${DRIVE_FOLDER_MIME}'`);
      break;
    case 'images':
      clauses.push("mimeType contains 'image/'");
      break;
    case 'pdf':
      clauses.push("mimeType = 'application/pdf'");
      break;
    case 'docs':
      clauses.push(
        "(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' or mimeType = 'application/msword')"
      );
      break;
    case 'sheets':
      clauses.push(
        "(mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or mimeType = 'application/vnd.ms-excel')"
      );
      break;
    default:
      break;
  }

  const query = new URLSearchParams({
    q: clauses.join(' and '),
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,iconLink,thumbnailLink,webViewLink,webContentLink,parents,trashed)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: String(pageSize),
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  if (pageToken) {
    query.set('pageToken', pageToken);
  }

  const res = await fetch(`${DRIVE_API_BASE}/files?${query.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await handleDriveResponse<{
    files?: DriveFileItem[];
    nextPageToken?: string;
  }>(res);
  return {
    files: data.files ?? [],
    nextPageToken: data.nextPageToken,
  };
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId = 'root'
): Promise<DriveFileItem> {
  const cleanName = name.trim();
  if (!cleanName) {
    throw new DriveApiError('Folder name cannot be empty.', 400);
  }
  const res = await fetch(`${DRIVE_API_BASE}/files?supportsAllDrives=true`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: cleanName,
      mimeType: DRIVE_FOLDER_MIME,
      parents: [parentId],
    }),
  });
  return handleDriveResponse<DriveFileItem>(res);
}

export async function uploadFileToDrive(
  accessToken: string,
  file: File,
  parentId = 'root'
): Promise<DriveFileItem> {
  const metadata = {
    name: file.name,
    parents: [parentId],
  };

  const boundary = `ec_drive_${Math.random().toString(36).slice(2)}`;
  const metaPart = JSON.stringify(metadata);
  const body = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaPart}\r\n`,
      `--${boundary}\r\nContent-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`,
      file,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const res = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size,modifiedTime,iconLink,thumbnailLink,webViewLink,webContentLink,parents`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body,
    }
  );
  return handleDriveResponse<DriveFileItem>(res);
}

export const CAREERS_DRIVE_ROOT_FOLDER =
  'طلبات التوظيف - المقاولات التخصصية كرينز';

function sanitizeDriveFolderName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, 100) || 'Applicant';
}

export async function findOrCreateDriveFolder(
  accessToken: string,
  name: string,
  parentId = 'root'
): Promise<DriveFileItem> {
  const cleanName = sanitizeDriveFolderName(name);
  const clauses = [
    `name = '${escapeQueryValue(cleanName)}'`,
    `mimeType = '${DRIVE_FOLDER_MIME}'`,
    `'${escapeQueryValue(parentId)}' in parents`,
    'trashed = false',
  ];
  const query = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,mimeType,webViewLink,parents)',
    pageSize: '5',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const searchRes = await fetch(`${DRIVE_API_BASE}/files?${query.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const found = await handleDriveResponse<{ files?: DriveFileItem[] }>(searchRes);
  const existingFolder = found.files?.[0];
  if (existingFolder?.id) {
    return existingFolder;
  }

  const createRes = await fetch(
    `${DRIVE_API_BASE}/files?supportsAllDrives=true&fields=id,name,mimeType,webViewLink,parents`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: cleanName,
        mimeType: DRIVE_FOLDER_MIME,
        parents: [parentId],
      }),
    }
  );
  return handleDriveResponse<DriveFileItem>(createRes);
}

export interface ApplicantCvUploadResult {
  rootFolderId: string;
  folderId: string;
  folderUrl: string;
  fileId: string;
  fileUrl: string;
  fileName: string;
}

export async function uploadApplicantCvToDrive(
  accessToken: string,
  applicantFullName: string,
  file: File,
  rootFolderName = CAREERS_DRIVE_ROOT_FOLDER
): Promise<ApplicantCvUploadResult> {
  const rootFolder = await findOrCreateDriveFolder(
    accessToken,
    rootFolderName,
    'root'
  );
  const applicantFolder = await findOrCreateDriveFolder(
    accessToken,
    applicantFullName,
    rootFolder.id
  );
  const uploaded = await uploadFileToDrive(accessToken, file, applicantFolder.id);

  const folderUrl =
    applicantFolder.webViewLink ||
    `https://drive.google.com/drive/folders/${encodeURIComponent(applicantFolder.id)}`;
  const fileUrl =
    uploaded.webViewLink ||
    `https://drive.google.com/file/d/${encodeURIComponent(uploaded.id)}/view`;

  return {
    rootFolderId: rootFolder.id,
    folderId: applicantFolder.id,
    folderUrl,
    fileId: uploaded.id,
    fileUrl,
    fileName: uploaded.name || file.name,
  };
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const cleanName = newName.trim();
  if (!cleanName) {
    throw new DriveApiError('File name cannot be empty.', 400);
  }
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=id,name,mimeType,size,modifiedTime,webViewLink,webContentLink`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: cleanName }),
    }
  );
  return handleDriveResponse<DriveFileItem>(res);
}

export async function moveDriveFileToTrash(
  accessToken: string,
  fileId: string
): Promise<DriveFileItem> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    }
  );
  return handleDriveResponse<DriveFileItem>(res);
}

export async function deleteDriveFilePermanently(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  await handleDriveResponse<void>(res);
}

export async function downloadDriveFile(
  accessToken: string,
  file: DriveFileItem
): Promise<void> {
  let url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}?alt=media`;
  let downloadName = file.name;

  if (file.mimeType === 'application/vnd.google-apps.document') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=application/pdf`;
    if (!downloadName.toLowerCase().endsWith('.pdf')) downloadName += '.pdf';
  } else if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`;
    if (!downloadName.toLowerCase().endsWith('.xlsx')) downloadName += '.xlsx';
  } else if (file.mimeType === 'application/vnd.google-apps.presentation') {
    url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=application/pdf`;
    if (!downloadName.toLowerCase().endsWith('.pdf')) downloadName += '.pdf';
  }

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new DriveApiError(`Download failed (${res.status})`, res.status);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = downloadName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
