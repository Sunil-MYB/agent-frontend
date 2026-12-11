'use client';

import {
  ConnectionState,
  DataStreamError,
  DataStreamErrorReason,
  DisconnectReason,
  type Room,
  RoomEvent,
} from 'livekit-client';
import { type MutableRefObject, useEffect, useRef, useState } from 'react';

export type SafeTranscriptionItem = {
  text: string;
  participantInfo: { identity: string };
  streamInfo: { id: string; attributes?: Record<string, string> };
};

const TRANSCRIPTION_TOPIC = 'lk.transcription';
const SEGMENT_ATTR = 'lk.segment_id';

export function isIntentionalStreamClosure(
  error: unknown,
  opts: {
    intentionalEnd?: boolean;
    roomState?: ConnectionState;
    disconnectReason?: DisconnectReason;
  },
): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') return true;
  if ((error as { name?: string } | null)?.name === 'AbortError') return true;

  const isDataStreamErr =
    error instanceof DataStreamError ||
    (error as { name?: string } | null)?.name === 'DataStreamError';
  if (!isDataStreamErr) return false;

  const reason = (error as { reason?: DataStreamErrorReason }).reason;
  const message = error instanceof Error ? error.message : String(error ?? '');
  const isAbnormalEnd =
    reason === DataStreamErrorReason.AbnormalEnd ||
    message.includes('Room disconnected in the middle of receiving data') ||
    message.includes('disconnected in the middle of sending data');
  if (!isAbnormalEnd) return false;

  if (opts.intentionalEnd) return true;
  if (
    opts.disconnectReason === DisconnectReason.CLIENT_INITIATED ||
    opts.disconnectReason === DisconnectReason.ROOM_DELETED
  ) {
    return true;
  }
  return false;
}

export function useSafeTranscriptions({
  room,
  intentionalEndRef,
  verifyMeetingEnded,
  onConfirmedEnded,
  onUnexpectedStreamError,
}: {
  room: Room;
  intentionalEndRef?: MutableRefObject<boolean>;
  verifyMeetingEnded?: () => Promise<boolean>;
  onConfirmedEnded?: () => void;
  onUnexpectedStreamError?: (error: Error) => void;
}): SafeTranscriptionItem[] {
  const [streams, setStreams] = useState<SafeTranscriptionItem[]>([]);
  const mountedRef = useRef(true);
  const disconnectReasonRef = useRef<DisconnectReason | undefined>(undefined);
  const verifyRef = useRef(verifyMeetingEnded);
  const onEndedRef = useRef(onConfirmedEnded);
  const onErrRef = useRef(onUnexpectedStreamError);
  verifyRef.current = verifyMeetingEnded;
  onEndedRef.current = onConfirmedEnded;
  onErrRef.current = onUnexpectedStreamError;

  useEffect(() => {
    mountedRef.current = true;
    disconnectReasonRef.current = undefined;
    const abortController = new AbortController();
    let list: SafeTranscriptionItem[] = [];

    const onDisconnected = (reason?: DisconnectReason) => {
      disconnectReasonRef.current = reason;
      if (
        intentionalEndRef?.current ||
        reason === DisconnectReason.CLIENT_INITIATED ||
        reason === DisconnectReason.ROOM_DELETED
      ) {
        abortController.abort();
      }
    };
    room.on(RoomEvent.Disconnected, onDisconnected);

    try {
      room.unregisterTextStreamHandler(TRANSCRIPTION_TOPIC);
    } catch {
      // Ignore when nothing was registered yet.
    }

    try {
      room.registerTextStreamHandler(TRANSCRIPTION_TOPIC, async (reader, participantInfo) => {
        if (!mountedRef.current || abortController.signal.aborted || intentionalEndRef?.current) {
          try {
            await reader[Symbol.asyncIterator]().return();
          } catch {}
          return;
        }
        const segmentId = reader.info.attributes?.[SEGMENT_ATTR];
        const isTranscription = Boolean(segmentId);
        let accumulated = '';
        try {
          reader.withAbortSignal(abortController.signal);
          for await (const chunk of reader) {
            if (!mountedRef.current || abortController.signal.aborted || intentionalEndRef?.current) {
              break;
            }
            accumulated += chunk;
            const nextEntry: SafeTranscriptionItem = {
              text: accumulated,
              participantInfo,
              streamInfo: reader.info,
            };
            const idx = list.findIndex(
              item =>
                item.streamInfo.id === reader.info.id ||
                (isTranscription && item.streamInfo.attributes?.[SEGMENT_ATTR] === segmentId),
            );
            list =
              idx !== -1
                ? list.map((item, i) => (i === idx ? { ...item, text: accumulated, streamInfo: reader.info } : item))
                : [...list, nextEntry];
            if (mountedRef.current) {
              setStreams(list);
            }
          }
        } catch (err) {
          if (!mountedRef.current || abortController.signal.aborted) return;
          if (
            isIntentionalStreamClosure(err, {
              intentionalEnd: intentionalEndRef?.current,
              roomState: room.state,
              disconnectReason: disconnectReasonRef.current,
            })
          ) {
            return;
          }
          // Brief grace check in case ROOM_DELETED / meeting_ended raced just after clearControllers().
          await new Promise(resolve => setTimeout(resolve, 250));
          if (!mountedRef.current || abortController.signal.aborted || intentionalEndRef?.current) {
            return;
          }
          if (verifyRef.current) {
            try {
              const ended = await verifyRef.current();
              if (ended) {
                if (intentionalEndRef) intentionalEndRef.current = true;
                onEndedRef.current?.();
                return;
              }
            } catch {
              // Fall through to unexpected stream error handler below.
            }
          }
          const normalized = err instanceof Error ? err : new Error(String(err ?? 'Stream interrupted'));
          onErrRef.current?.(normalized);
        }
      });
    } catch {
      // Handler registration guard in case of rapid StrictMode double-mount.
    }

    return () => {
      mountedRef.current = false;
      abortController.abort();
      room.off(RoomEvent.Disconnected, onDisconnected);
      try {
        room.unregisterTextStreamHandler(TRANSCRIPTION_TOPIC);
      } catch {
        // Ignore if already unregistered.
      }
    };
  }, [intentionalEndRef, room]);

  return streams;
}
