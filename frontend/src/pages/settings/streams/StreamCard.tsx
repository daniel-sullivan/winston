import React, { useRef, useState } from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  IconButton,
  Button,
  TextField,
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Snackbar,
} from '@mui/material';
import { Edit, Delete, Save, Cancel } from '@mui/icons-material';
import {
  type Stream,
  type SubStream,
  type SubStreamDraft,
  useUpdateStream,
  useCreateStream,
  useBatchSubStreamOperations,
} from '@/shared/streams-hooks';
import { SubstreamsList, type SubstreamsListHandle } from './SubstreamsList';

interface StreamCardProps {
  stream: Stream | null; // null indicates create mode
  isEditing: boolean;
  isCreateMode?: boolean;
  onEnterEdit: () => void;
  onExitEdit: () => void;
  onDelete: () => void;
}

export function StreamCard({ stream, isEditing, isCreateMode = false, onEnterEdit, onExitEdit, onDelete }: StreamCardProps) {
  const [streamName, setStreamName] = useState(stream?.name || '');
  const [drafts, setDrafts] = useState<SubStreamDraft[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [createdStreamId, setCreatedStreamId] = useState<string | null>(null);

  const substreamsRef = useRef<SubstreamsListHandle>(null);

  const updateStreamMutation = useUpdateStream();
  const createStreamMutation = useCreateStream();
  const batchSubStreamMutation = useBatchSubStreamOperations();

  // Reset local state when exiting edit mode
  React.useEffect(() => {
    if (!isEditing) {
      setStreamName(stream?.name || '');
      setDrafts([]);
      setSaveError(null);
      setCreatedStreamId(null);
    }
  }, [isEditing, stream?.name]);

  const canSave = substreamsRef.current?.canSave() ?? false;

  // Check for changes: stream name change OR substream changes (including deletions)
  const hasChanges = React.useMemo(() => {
    if (isCreateMode) {
      // In create mode, we have changes if there's a name or any drafts
      return streamName.trim().length > 0 || drafts.length > 0;
    }

    if (!stream) return false;

    // Stream name changed
    if (streamName !== stream.name) {
      return true;
    }

    // If we're not in editing mode, no changes
    if (!isEditing) {
      return false;
    }

    // Check if number of substreams changed (including all deleted)
    if (drafts.length !== stream.subStreams.length) {
      return true;
    }

    // Check if any existing substreams were modified
    return drafts.some(d => d.isNew || hasSubStreamChanges(d, stream));
  }, [isCreateMode, streamName, stream?.name, stream?.subStreams.length, isEditing, drafts, stream]);

  // Auto-create stream when user tries to add substream in create mode
  const handleAutoCreateStream = async (): Promise<string> => {
    if (!isCreateMode || createdStreamId) {
      return createdStreamId || stream?.id || '';
    }

    if (!streamName.trim()) {
      throw new Error('Stream name is required');
    }

    try {
      const newStream = await createStreamMutation.mutateAsync({ name: streamName.trim() });
      setCreatedStreamId(newStream.id);
      return newStream.id;
    } catch (error) {
      throw new Error(`Failed to create stream: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleSave = async () => {
    if (!substreamsRef.current || !canSave) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      let streamId: string;

      if (isCreateMode) {
        // Create mode - ensure stream exists
        streamId = await handleAutoCreateStream();
      } else if (stream) {
        // Edit mode - use existing stream
        streamId = stream.id;

        // Update stream if name changed
        if (streamName !== stream.name) {
          await updateStreamMutation.mutateAsync({
            streamId: stream.id,
            name: streamName,
          });
        }
      } else {
        throw new Error('Invalid state: no stream in edit mode');
      }

      // Process substream changes
      const currentDrafts = substreamsRef.current.getDrafts();
      if (currentDrafts.length > 0 || (!isCreateMode && stream?.subStreams.length)) {
        const targetStream = isCreateMode
          ? { id: streamId, name: streamName, subStreams: [] }
          : stream!;
        await processSubStreamChanges(targetStream, currentDrafts);
      }

      // Success - exit edit mode
      onExitEdit();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Failed to save changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setStreamName(stream?.name || '');
    setDrafts([]);
    setSaveError(null);
    setCreatedStreamId(null);
    onExitEdit();
  };

  const processSubStreamChanges = async (targetStream: { id: string; name: string; subStreams: SubStream[] }, drafts: SubStreamDraft[]) => {
    const existingSubStreams = targetStream.subStreams;
    const draftIds = new Set(drafts.filter(d => !d.isNew).map(d => d.id));

    // Prepare batch operations
    const operations: {
      deletions?: { streamId: string; subStreamId: string }[];
      creations?: { streamId: string; name: string; rtspUrl: string }[];
      updates?: { subStreamId: string; name: string; rtspUrl: string }[];
    } = {};

    // 1. Collect deletions
    const deletions = existingSubStreams
      .filter(existing => !draftIds.has(existing.id))
      .map(existing => ({
        streamId: targetStream.id,
        subStreamId: existing.id,
      }));

    if (deletions.length > 0) {
      operations.deletions = deletions;
    }

    // 2. Collect creations (use the target stream ID)
    const creations = drafts
      .filter(d => d.isNew)
      .map(draft => ({
        streamId: targetStream.id, // Use the target stream ID
        name: draft.name,
        rtspUrl: draft.rtspUrl,
      }));

    if (creations.length > 0) {
      operations.creations = creations;
    }

    // 3. Collect updates (name or RTSP URL changed - backend will test and save)
    const updates: { subStreamId: string; name: string; rtspUrl: string }[] = [];

    for (const draft of drafts.filter(d => !d.isNew)) {
      const existing = existingSubStreams.find((s: SubStream) => s.id === draft.id);
      if (!existing || !draft.id) continue;

      // Check if name or RTSP URL changed
      if (draft.name !== existing.name || draft.rtspUrl !== existing.rtspUrl) {
        updates.push({
          subStreamId: draft.id,
          name: draft.name,
          rtspUrl: draft.rtspUrl,
        });
      }
    }

    if (updates.length > 0) {
      operations.updates = updates;
    }

    // Execute all operations in a single batch
    if (Object.keys(operations).length > 0) {
      await batchSubStreamMutation.mutateAsync(operations);
    }
  };

  if (isEditing) {
    return (
      <>
        <Card sx={{ minWidth: 300 }}>
          <CardContent>
            <TextField
              label="Stream Name"
              value={streamName}
              onChange={(e) => setStreamName(e.target.value)}
              fullWidth
              size="small"
              sx={{ mb: 2 }}
              required
            />

            <SubstreamsList
              ref={substreamsRef}
              subStreams={stream?.subStreams || []}
              isEditing={isEditing}
              onDraftsChange={setDrafts}
              onAutoCreateStream={isCreateMode ? handleAutoCreateStream : undefined}
            />

            {saveError && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {saveError}
              </Alert>
            )}
          </CardContent>

          <CardActions sx={{ justifyContent: 'space-between' }}>
            <Button
              onClick={handleCancel}
              disabled={isSaving}
              startIcon={<Cancel />}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!canSave || !hasChanges || isSaving}
              variant="contained"
              startIcon={<Save />}
            >
              {isSaving ? 'Saving...' : isCreateMode ? 'Create' : 'Save'}
            </Button>
          </CardActions>
        </Card>

        <Snackbar
          open={!!saveError}
          autoHideDuration={6000}
          onClose={() => setSaveError(null)}
        >
          <Alert severity="error" onClose={() => setSaveError(null)}>
            {saveError}
          </Alert>
        </Snackbar>
      </>
    );
  }

  // View mode - only render if we have a stream (not in create mode)
  if (!stream) {
    return null;
  }

  return (
    <>
      <Card
        sx={{
          minWidth: 300,
          cursor: 'pointer',
          '&:hover': { bgcolor: 'action.hover' },
        }}
        onClick={onEnterEdit}
      >
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
            <Typography variant="h6" component="h3">
              {stream.name}
            </Typography>
            <Box>
              <IconButton size="small" onClick={(e) => { e.stopPropagation(); onEnterEdit(); }}>
                <Edit />
              </IconButton>
              <IconButton
                size="small"
                color="error"
                onClick={(e) => { e.stopPropagation(); setDeleteDialogOpen(true); }}
              >
                <Delete />
              </IconButton>
            </Box>
          </Box>

          <SubstreamsList
            subStreams={stream.subStreams}
            isEditing={false}
          />
        </CardContent>
      </Card>

      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      >
        <DialogTitle>Delete Stream</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete "{stream.name}"? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={() => {
              setDeleteDialogOpen(false);
              onDelete();
            }}
            color="error"
            variant="contained"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function hasSubStreamChanges(draft: SubStreamDraft, stream: Stream): boolean {
  const existing = stream.subStreams.find((s: SubStream) => s.id === draft.id);
  if (!existing) return true; // New substream

  // Check name or RTSP URL changes (metadata resolution/codec are read-only)
  return draft.name !== existing.name || draft.rtspUrl !== existing.rtspUrl;
}
