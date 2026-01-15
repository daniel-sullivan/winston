import React, { useState, useImperativeHandle, forwardRef, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  IconButton,
  TextField,
  Stack,
  Alert,
} from '@mui/material';
import { Add, Delete } from '@mui/icons-material';
import {
  type SubStream,
  type SubStreamDraft,
  subStreamToDraft,
  createNewSubStreamDraft,
} from '@/shared/streams-hooks';

interface SubstreamsListProps {
  subStreams: SubStream[];
  isEditing: boolean;
  onDraftsChange?: (drafts: SubStreamDraft[]) => void;
  onAutoCreateStream?: () => Promise<string>;
}

export interface SubstreamsListHandle {
  getDrafts: () => SubStreamDraft[];
  canSave: () => boolean;
  getBlockingReasons: () => string[];
}

export const SubstreamsList = forwardRef<SubstreamsListHandle, SubstreamsListProps>(
  ({ subStreams, isEditing, onDraftsChange, onAutoCreateStream }, ref) => {
    const [drafts, setDrafts] = useState<SubStreamDraft[]>([]);
    const [isInitialized, setIsInitialized] = useState(false);

    // Initialize drafts when entering edit mode
    React.useEffect(() => {
      if (isEditing && !isInitialized) {
        const initialDrafts = subStreams.map(subStreamToDraft);
        setDrafts(initialDrafts);
        setIsInitialized(true);
        onDraftsChange?.(initialDrafts);
      } else if (!isEditing) {
        setDrafts([]);
        setIsInitialized(false);
      }
    }, [isEditing, subStreams, isInitialized, onDraftsChange]);

    // Update parent when drafts change
    React.useEffect(() => {
      if (isEditing) {
        onDraftsChange?.(drafts);
      }
    }, [drafts, isEditing, onDraftsChange]);

    const updateDraft = useCallback((index: number, updates: Partial<SubStreamDraft>) => {
      setDrafts(prev => {
        const newDrafts = [...prev];
        const current = newDrafts[index];
        if (!current) return prev;

        newDrafts[index] = { ...current, ...updates };
        return newDrafts;
      });
    }, []);

    const addSubStream = useCallback(async () => {
      // If we have auto-create callback, trigger it to ensure stream exists
      if (onAutoCreateStream) {
        try {
          await onAutoCreateStream();
        } catch (error) {
          // Handle error - could show a toast or alert
          console.error('Failed to auto-create stream:', error);
          return;
        }
      }

      setDrafts(prev => [...prev, createNewSubStreamDraft()]);
    }, [onAutoCreateStream]);

    const removeDraft = useCallback((index: number) => {
      setDrafts(prev => prev.filter((_, i) => i !== index));
    }, []);

    const canSave = useCallback(() => {
      // All drafts must have name and RTSP URL filled in
      return drafts.every(draft => draft.name.trim() !== '' && draft.rtspUrl.trim() !== '');
    }, [drafts]);

    const getBlockingReasons = useCallback(() => {
      const reasons: string[] = [];

      drafts.forEach((draft, index) => {
        if (!draft.name.trim()) {
          reasons.push(`SubStream ${index + 1}: Name required`);
        }
        if (!draft.rtspUrl.trim()) {
          reasons.push(`SubStream ${index + 1}: RTSP URL required`);
        }
      });

      return reasons;
    }, [drafts]);

    useImperativeHandle(ref, () => ({
      getDrafts: () => drafts,
      canSave,
      getBlockingReasons,
    }), [drafts, canSave, getBlockingReasons]);

    if (!isEditing) {
      // View mode - readonly list
      return (
        <Box>
          <Typography variant="h6" gutterBottom>
            SubStreams
          </Typography>
          {subStreams.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No substreams configured
            </Typography>
          ) : (
            <Stack spacing={1}>
              {subStreams.map((subStream) => (
                <Box
                  key={subStream.id}
                  sx={{
                    p: 2,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                    bgcolor: 'background.paper',
                  }}
                >
                  <Typography variant="subtitle1">{subStream.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {subStream.rtspUrl}
                  </Typography>
                  {(subStream.resolutionW > 0 && subStream.resolutionH > 0) && (
                    <Typography variant="body2" color="text.secondary">
                      {subStream.resolutionW}×{subStream.resolutionH}
                      {subStream.codec && ` • ${subStream.codec}`}
                    </Typography>
                  )}
                </Box>
              ))}
            </Stack>
          )}
        </Box>
      );
    }

    // Edit mode
    return (
      <Box>
        <Typography variant="h6" gutterBottom>
          SubStreams
        </Typography>

        <Stack spacing={2}>
          {drafts.map((draft, index) => (
            <Box
              key={draft.id}
              sx={{
                p: 2,
                border: 1,
                borderColor: draft.isNew ? 'primary.main' : 'divider',
                borderRadius: 1,
                bgcolor: 'background.paper',
              }}
            >
              <Stack spacing={2}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TextField
                    label="Name"
                    value={draft.name}
                    onChange={(e) => updateDraft(index, { name: e.target.value })}
                    size="small"
                    required
                    sx={{ flex: 1 }}
                  />
                  <IconButton
                    onClick={() => removeDraft(index)}
                    color="error"
                    size="small"
                  >
                    <Delete />
                  </IconButton>
                </Box>

                <TextField
                  label="RTSP URL"
                  value={draft.rtspUrl}
                  onChange={(e) => updateDraft(index, { rtspUrl: e.target.value })}
                  size="small"
                  required
                  fullWidth
                  placeholder="rtsp://..."
                  helperText="Metadata (resolution, codec) will be detected on save"
                />
              </Stack>
            </Box>
          ))}

          <Button
            variant="outlined"
            startIcon={<Add />}
            onClick={addSubStream}
            sx={{ alignSelf: 'flex-start' }}
          >
            Add SubStream
          </Button>

          {drafts.length > 0 && !canSave() && (
            <Alert severity="warning">
              <Typography variant="body2">
                Cannot save until all issues are resolved:
              </Typography>
              <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
                {getBlockingReasons().map((reason, index) => (
                  <li key={index}>
                    <Typography variant="body2">{reason}</Typography>
                  </li>
                ))}
              </ul>
            </Alert>
          )}
        </Stack>
      </Box>
    );
  }
);

SubstreamsList.displayName = 'SubstreamsList';
