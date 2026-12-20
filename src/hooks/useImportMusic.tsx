import { useRef, useCallback } from 'react';
import { useLibraryStore } from '@/store/libraryStore';
import { useUIStore } from '@/store/uiStore';

/**
 * Shared hidden file/folder input hook for importing local music into OPFS/IndexedDB.
 */
export function useImportMusic() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const importFiles = useLibraryStore((s) => s.importFiles);
  const isImporting = useLibraryStore((s) => s.isImporting);
  const showToast = useUIStore((s) => s.showToast);

  const handleSelected = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const result = await importFiles(files);

      if (result.added > 0) {
        const dup = result.skippedDuplicates > 0 ? ` (${result.skippedDuplicates} skipped)` : '';
        showToast(
          `Added ${result.added} ${result.added === 1 ? 'song' : 'songs'}${dup}`,
          'success'
        );
      } else if (result.skippedDuplicates > 0) {
        showToast(
          `All ${result.skippedDuplicates} selected ${result.skippedDuplicates === 1 ? 'song is' : 'songs are'} already in your library`,
          'info'
        );
      } else {
        showToast('No supported audio files found', 'warning');
      }

      if (result.failed > 0) {
        showToast(`${result.failed} file(s) could not be imported`, 'error');
      }
    },
    [importFiles, showToast]
  );

  const openFilePicker = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }, []);

  const openFolderPicker = useCallback(() => {
    if (folderInputRef.current) {
      folderInputRef.current.value = '';
      folderInputRef.current.click();
    }
  }, []);

  const renderInputs = () => (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.aac,.flac,.wav,.ogg,.opus"
        multiple
        hidden
        onChange={(e) => void handleSelected(e.target.files)}
      />
      <input
        ref={folderInputRef}
        type="file"
        accept="audio/*"
        multiple
        hidden
        webkitdirectory=""
        onChange={(e) => void handleSelected(e.target.files)}
      />
    </>
  );

  return { openFilePicker, openFolderPicker, isImporting, renderInputs };
}
