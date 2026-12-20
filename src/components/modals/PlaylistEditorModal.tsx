import { useEffect, useState, type FormEvent } from 'react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { useLibraryStore } from '@/store/libraryStore';
import { useUIStore } from '@/store/uiStore';
import styles from './PlaylistEditorModal.module.scss';

export function PlaylistEditorModal() {
  const modal = useUIStore((s) => s.playlistModal);
  const close = () => useUIStore.getState().openPlaylistModal(null);
  const playlists = useLibraryStore((s) => s.playlists);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const updatePlaylist = useLibraryStore((s) => s.updatePlaylist);
  const showToast = useUIStore((s) => s.showToast);

  const editing = modal?.editingId
    ? playlists.find((p) => p.id === modal.editingId)
    : undefined;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (modal?.open) {
      setName(editing?.name ?? '');
      setDescription(editing?.description ?? '');
    }
  }, [modal?.open, editing?.id, editing?.name, editing?.description]);

  if (!modal?.open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    if (editing) {
      await updatePlaylist(editing.id, { name: trimmed, description });
      showToast('Playlist updated', 'success');
    } else {
      await createPlaylist(trimmed, description, modal.initialTrackIds ?? []);
      showToast(`Created playlist "${trimmed}"`, 'success');
    }
    close();
  };

  return (
    <BottomSheet
      open={modal.open}
      onClose={close}
      title={editing ? 'Edit Playlist' : 'New Playlist'}
    >
      <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
        <label className={styles.field}>
          <span className={styles.label}>Playlist Name</span>
          <input
            type="text"
            className={styles.input}
            placeholder="Late Night Drives"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            autoFocus
            required
          />
        </label>

        <label className={styles.field}>
          <span className={styles.label}>Description (optional)</span>
          <textarea
            className={styles.textarea}
            placeholder="Songs for calm nights..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={160}
          />
        </label>

        <div className={styles.actions}>
          <button type="button" className={styles.cancelBtn} onClick={close}>
            Cancel
          </button>
          <button type="submit" className={styles.saveBtn} disabled={!name.trim()}>
            {editing ? 'Save Changes' : 'Create Playlist'}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
