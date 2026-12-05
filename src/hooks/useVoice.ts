import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { api } from '@/lib/api';
import type { OpponentId } from '@/lib/types';

/**
 * Push-to-talk voice: record on the phone → backend transcribes (OpenAI) → text goes into the debate.
 * Replies are synthesized on the backend (OpenAI TTS) and streamed by URL. No keys on the device.
 */
export function useVoice() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recState = useAudioRecorderState(recorder, 200);
  const player = useAudioPlayer(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingSpeechId, setLoadingSpeechId] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const requestToken = useRef(0);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
  }, []);

  useEffect(() => {
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) setSpeakingId(null);
    });
    return () => sub.remove();
  }, [player]);

  const ensurePermission = useCallback(async () => {
    const current = await getRecordingPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) {
      Alert.alert('Microphone access is off', 'Enable the microphone for Pink Perspective in Settings to debate by voice.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    const res = await requestRecordingPermissionsAsync();
    return res.granted;
  }, []);

  const stopPlayback = useCallback(() => {
    requestToken.current++;
    try {
      player.pause();
    } catch {}
    setSpeakingId(null);
    setLoadingSpeechId(null);
  }, [player]);

  const startRecording = useCallback(async () => {
    if (!(await ensurePermission())) return false;
    stopPlayback();
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    return true;
  }, [ensurePermission, recorder, stopPlayback]);

  /** Stops recording and returns the transcript ('' if nothing was said). */
  const stopAndTranscribe = useCallback(async (): Promise<string> => {
    await recorder.stop();
    // Leave recording mode so replies play through the speaker, not the earpiece.
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    const uri = recorder.uri;
    if (!uri) return '';
    setTranscribing(true);
    try {
      const { text } = await api.transcribe(uri);
      return text;
    } finally {
      setTranscribing(false);
    }
  }, [recorder]);

  const cancelRecording = useCallback(async () => {
    try {
      await recorder.stop();
    } catch {}
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
  }, [recorder]);

  const speak = useCallback(
    async (id: string, text: string, opponentId: OpponentId) => {
      if (speakingId === id || loadingSpeechId === id) {
        stopPlayback();
        return;
      }
      stopPlayback();
      const token = ++requestToken.current;
      setLoadingSpeechId(id);
      try {
        const url = await api.speak(text, opponentId);
        if (token !== requestToken.current) return; // user tapped something else meanwhile
        player.replace({ uri: url });
        player.play();
        setSpeakingId(id);
      } finally {
        if (token === requestToken.current) setLoadingSpeechId(null);
      }
    },
    [player, speakingId, loadingSpeechId, stopPlayback],
  );

  return {
    isRecording: recState.isRecording,
    durationMs: recState.durationMillis,
    transcribing,
    speakingId,
    loadingSpeechId,
    startRecording,
    stopAndTranscribe,
    cancelRecording,
    speak,
    stopPlayback,
  };
}
