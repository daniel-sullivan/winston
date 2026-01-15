import { useState } from 'react';
import {
  Stack,
  Typography,
  Card,
  CardContent,
  Alert,
  CircularProgress,
  Box,
} from '@mui/material';
import { Add } from '@mui/icons-material';
import {
  useStreamsOverview,
  useDeleteStream,
} from '@/shared/streams-hooks';
import { StreamCard } from './StreamCard';

export function SettingsStreamsPage() {
  const [editingStreamId, setEditingStreamId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  const { data: streams, isLoading, error } = useStreamsOverview();
  const deleteStreamMutation = useDeleteStream();

  const handleDeleteStream = async (streamId: string) => {
    try {
      await deleteStreamMutation.mutateAsync(streamId);
      if (editingStreamId === streamId) {
        setEditingStreamId(null);
      }
    } catch (error) {
      console.error('Failed to delete stream:', error);
    }
  };

  const handleEnterEdit = (streamId: string) => {
    // Only allow one stream to be edited at a time
    if ((editingStreamId && editingStreamId !== streamId) || isCreatingNew) {
      return;
    }
    setEditingStreamId(streamId);
    setIsCreatingNew(false);
  };

  const handleExitEdit = () => {
    setEditingStreamId(null);
    setIsCreatingNew(false);
  };

  const handleStartCreate = () => {
    // Only allow creating if nothing else is being edited
    if (editingStreamId || isCreatingNew) {
      return;
    }
    setIsCreatingNew(true);
  };

  if (isLoading) {
    return (
      <Stack spacing={2} sx={{ mt: 2 }} alignItems="center">
        <CircularProgress />
        <Typography>Loading streams...</Typography>
      </Stack>
    );
  }

  if (error) {
    return (
      <Stack spacing={2} sx={{ mt: 2 }}>
        <Typography variant="h4">Streams</Typography>
        <Alert severity="error">
          Failed to load streams: {error.message}
        </Alert>
      </Stack>
    );
  }

  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      <Typography variant="h4">Streams</Typography>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 3,
        }}
      >
        {/* Existing Streams */}
        {streams?.map((stream) => (
          <StreamCard
            key={stream.id}
            stream={stream}
            isEditing={editingStreamId === stream.id}
            onEnterEdit={() => handleEnterEdit(stream.id)}
            onExitEdit={handleExitEdit}
            onDelete={() => handleDeleteStream(stream.id)}
          />
        ))}

        {/* Create Mode Stream Card */}
        {isCreatingNew && (
          <StreamCard
            stream={null} // null indicates create mode
            isEditing={true}
            isCreateMode={true}
            onEnterEdit={() => {}} // Not used in create mode
            onExitEdit={handleExitEdit}
            onDelete={() => {}} // Not used in create mode
          />
        )}

        {/* Add Stream Card */}
        <Card
          sx={{
            minHeight: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            border: 2,
            borderStyle: 'dashed',
            borderColor: 'primary.main',
            '&:hover': { bgcolor: 'action.hover' },
            opacity: (editingStreamId || isCreatingNew) ? 0.5 : 1,
            pointerEvents: (editingStreamId || isCreatingNew) ? 'none' : 'auto',
          }}
          onClick={handleStartCreate}
        >
          <CardContent sx={{ textAlign: 'center' }}>
            <Add sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />
            <Typography variant="h6" color="primary">
              Add Stream
            </Typography>
          </CardContent>
        </Card>
      </Box>

      {streams?.length === 0 && !isCreatingNew && (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography variant="body1" color="text.secondary">
            No streams configured. Click "Add Stream" to get started.
          </Typography>
        </Box>
      )}

      {/* Status indicators */}
      {deleteStreamMutation.isPending && (
        <Alert severity="info">Deleting stream...</Alert>
      )}
    </Stack>
  );
}