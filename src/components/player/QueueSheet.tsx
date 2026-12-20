import { useMemo } from 'react';
import {
  closestCenter,
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ListPlus, Trash2, X } from 'lucide-react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { CoverArt } from '@/components/common/CoverArt';
import { EqualizerBars } from '@/components/common/EqualizerBars';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useQueueStore } from '@/store/queueStore';
import { useUIStore } from '@/store/uiStore';
import type { Track } from '@/types/music';
import styles from './QueueSheet.module.scss';

interface SortableQueueRowProps {
  sortKey: string;
  track: Track;
  onPlay: () => void;
  onRemove: () => void;
}

function SortableQueueRow({ sortKey, track, onPlay, onRemove }: SortableQueueRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sortKey,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
      }}
      className={styles.row}
    >
      <button
        type="button"
        className={styles.handle}
        aria-label="Drag to reorder"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={18} />
      </button>

      <button type="button" className={styles.mainBtn} onClick={onPlay}>
        <CoverArt src={track.coverDataUrl} alt={track.title} seed={track.album} size="sm" rounded="sm" />
        <div className={styles.meta}>
          <span className={styles.title}>{track.title}</span>
          <span className={styles.artist}>{track.artist}</span>
        </div>
      </button>

      <button
        type="button"
        className={styles.removeBtn}
        onClick={onRemove}
        aria-label="Remove from queue"
      >
        <X size={17} />
      </button>
    </div>
  );
}

export function QueueSheet() {
  const isOpen = useUIStore((s) => s.isQueueOpen);
  const close = () => useUIStore.getState().setQueueOpen(false);
  const openPlaylistModal = useUIStore((s) => s.openPlaylistModal);
  const showToast = useUIStore((s) => s.showToast);

  const tracks = useLibraryStore((s) => s.tracks);
  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playTrackById = usePlayerStore((s) => s.playTrackById);

  const manualQueue = useQueueStore((s) => s.manualQueue);
  const contextQueue = useQueueStore((s) => s.contextQueue);
  const contextMeta = useQueueStore((s) => s.contextMeta);
  const removeManualAt = useQueueStore((s) => s.removeManualAt);
  const removeContextAt = useQueueStore((s) => s.removeContextAt);
  const reorderManualQueue = useQueueStore((s) => s.reorderManualQueue);
  const reorderContextQueue = useQueueStore((s) => s.reorderContextQueue);
  const clearManualQueue = useQueueStore((s) => s.clearManualQueue);
  const jumpToManualAt = useQueueStore((s) => s.jumpToManualAt);
  const jumpToContextAt = useQueueStore((s) => s.jumpToContextAt);

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const currentTrack = currentTrackId ? trackMap.get(currentTrackId) : undefined;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 140, tolerance: 5 } })
  );

  const manualKeys = manualQueue.map((id, i) => `m_${i}_${id}`);
  const contextKeys = contextQueue.map((id, i) => `c_${i}_${id}`);

  const handleManualDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = manualKeys.indexOf(String(active.id));
    const newIdx = manualKeys.indexOf(String(over.id));
    if (oldIdx >= 0 && newIdx >= 0) {
      reorderManualQueue(arrayMove(manualQueue, oldIdx, newIdx));
    }
  };

  const handleContextDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = contextKeys.indexOf(String(active.id));
    const newIdx = contextKeys.indexOf(String(over.id));
    if (oldIdx >= 0 && newIdx >= 0) {
      reorderContextQueue(arrayMove(contextQueue, oldIdx, newIdx));
    }
  };

  const handleSaveAsPlaylist = () => {
    const ids = Array.from(
      new Set([
        ...(currentTrackId ? [currentTrackId] : []),
        ...manualQueue,
        ...contextQueue,
      ])
    );
    if (ids.length === 0) return;
    openPlaylistModal({ initialTrackIds: ids });
    close();
  };

  return (
    <BottomSheet
      open={isOpen}
      onClose={close}
      title="Up Next"
      tall
      headerRight={
        <button
          type="button"
          className={styles.saveBtn}
          onClick={handleSaveAsPlaylist}
          disabled={!currentTrack && manualQueue.length === 0 && contextQueue.length === 0}
          title="Save queue as playlist"
        >
          <ListPlus size={18} />
          <span>Save</span>
        </button>
      }
    >
      <div className={styles.wrap}>
        {currentTrack && (
          <section className={styles.section}>
            <div className={styles.secHeader}>
              <h3>Now Playing</h3>
            </div>
            <div className={styles.nowCard}>
              <CoverArt
                src={currentTrack.coverDataUrl}
                alt={currentTrack.title}
                seed={currentTrack.album}
                size="sm"
                rounded="sm"
              />
              <div className={styles.meta}>
                <span className={styles.nowTitle}>{currentTrack.title}</span>
                <span className={styles.artist}>{currentTrack.artist}</span>
              </div>
              <EqualizerBars active={isPlaying} />
            </div>
          </section>
        )}

        {manualQueue.length > 0 && (
          <section className={styles.section}>
            <div className={styles.secHeader}>
              <h3>Next in Queue ({manualQueue.length})</h3>
              <button
                type="button"
                className={styles.clearBtn}
                onClick={() => {
                  clearManualQueue();
                  showToast('Cleared manual queue', 'info');
                }}
              >
                <Trash2 size={14} />
                <span>Clear</span>
              </button>
            </div>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleManualDragEnd}
            >
              <SortableContext items={manualKeys} strategy={verticalListSortingStrategy}>
                <div className={styles.list}>
                  {manualQueue.map((id, idx) => {
                    const track = trackMap.get(id);
                    if (!track) return null;
                    return (
                      <SortableQueueRow
                        key={manualKeys[idx]}
                        sortKey={manualKeys[idx]}
                        track={track}
                        onPlay={() => {
                          const nextId = jumpToManualAt(idx);
                          if (nextId) void playTrackById(nextId, true, 0);
                        }}
                        onRemove={() => removeManualAt(idx)}
                      />
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          </section>
        )}

        <section className={styles.section}>
          <div className={styles.secHeader}>
            <h3>Next from {contextMeta.name}</h3>
          </div>
          {contextQueue.length === 0 ? (
            <p className={styles.empty}>No more upcoming tracks in this queue.</p>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleContextDragEnd}
            >
              <SortableContext items={contextKeys} strategy={verticalListSortingStrategy}>
                <div className={styles.list}>
                  {contextQueue.slice(0, 60).map((id, idx) => {
                    const track = trackMap.get(id);
                    if (!track) return null;
                    return (
                      <SortableQueueRow
                        key={contextKeys[idx]}
                        sortKey={contextKeys[idx]}
                        track={track}
                        onPlay={() => {
                          const nextId = jumpToContextAt(idx);
                          if (nextId) void playTrackById(nextId, true, 0);
                        }}
                        onRemove={() => removeContextAt(idx)}
                      />
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </section>
      </div>
    </BottomSheet>
  );
}
