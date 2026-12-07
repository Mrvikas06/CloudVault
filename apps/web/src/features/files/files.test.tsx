import { type FileItem } from '@cloudvault/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUploadStore } from '@/stores/upload.store';
import { Dropzone } from './Dropzone';
import { FileGridView } from './FileGridView';
import { FileListView } from './FileListView';
import { UploadQueue } from './UploadQueue';

const sampleFiles: FileItem[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    ownerId: '22222222-2222-2222-2222-222222222222',
    folderId: null,
    name: 'architecture.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 2048,
    status: 'ready',
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
  },
];

describe('Storage & Files UI', () => {
  beforeEach(() => {
    useUploadStore.setState({ items: [], onFileCompleted: null });
  });

  it('calls onFilesSelected when files are chosen in Dropzone', () => {
    const onFilesSelected = vi.fn();
    render(<Dropzone onFilesSelected={onFilesSelected} />);

    const input = screen.getByLabelText('Choose files to upload');
    const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [file] } });

    expect(onFilesSelected).toHaveBeenCalledWith([file]);
  });

  it('renders file list and grid views with download button', () => {
    const { rerender } = render(<FileListView files={sampleFiles} />);
    expect(screen.getByText('architecture.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download architecture.pdf' })).toBeInTheDocument();

    rerender(<FileGridView files={sampleFiles} />);
    expect(screen.getByText('architecture.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download architecture.pdf' })).toBeInTheDocument();
  });

  it('renders upload queue with error state, cancel, and retry controls', () => {
    const retrySpy = vi.fn();
    const cancelSpy = vi.fn();
    const dummyFile = new File(['abc'], 'broken.pdf', { type: 'application/pdf' });
    const uploadingFile = new File(['def'], 'active.png', { type: 'image/png' });

    useUploadStore.setState({
      items: [
        {
          id: 'err-1',
          file: dummyFile,
          fileName: 'broken.pdf',
          sizeBytes: 1024,
          folderId: null,
          uploadedBytes: 0,
          progress: 20,
          status: 'error',
          errorMessage: 'Network failure',
          fileId: null,
          uploadId: null,
          abortController: null,
        },
        {
          id: 'up-1',
          file: uploadingFile,
          fileName: 'active.png',
          sizeBytes: 2048,
          folderId: null,
          uploadedBytes: 1024,
          progress: 50,
          status: 'uploading',
          errorMessage: null,
          fileId: null,
          uploadId: null,
          abortController: new AbortController(),
        },
      ],
      retryUpload: retrySpy,
      cancelUpload: cancelSpy,
    });

    render(<UploadQueue />);

    expect(screen.getByRole('alert')).toHaveTextContent('Network failure');
    fireEvent.click(screen.getByRole('button', { name: 'Retry upload for broken.pdf' }));
    expect(retrySpy).toHaveBeenCalledWith('err-1');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel upload for active.png' }));
    expect(cancelSpy).toHaveBeenCalledWith('up-1');
  });
});
