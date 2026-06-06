import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, CameraType, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS, TYPOGRAPHY } from '../../core/theme/theme';
import { useAuthStore } from '../../store/authStore';
import { CaptureHandler } from './captureHandler';
import { UploadQueueDb } from '../sync/uploadQueueDb';
import { MediaItem } from '../../models/types';

export default function CameraScreen() {
  const { logout } = useAuthStore();
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const isFocused = useIsFocused();

  // Expo Camera permissions
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  const cameraRef = useRef<CameraView>(null);

  // Camera settings
  const [cameraFacing, setCameraFacing] = useState<CameraType>('back');
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [mode, setMode] = useState<'photo' | 'video'>('photo');

  // UI states
  const [isRecording, setIsRecording] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [lastCapture, setLastCapture] = useState<MediaItem | null>(null);

  // Load last capture thumbnail on focus
  useEffect(() => {
    if (isFocused) {
      loadLastCapture();
    }
  }, [isFocused]);

  const loadLastCapture = async () => {
    try {
      const items = await UploadQueueDb.getMediaItems();
      if (items.length > 0) {
        setLastCapture(items[0]);
      } else {
        setLastCapture(null);
      }
    } catch (e) {
      console.warn('Failed to load last capture thumbnail:', e);
    }
  };

  const handleRequestPermissions = async () => {
    try {
      const cameraResult = await requestCameraPermission();
      const micResult = await requestMicPermission();

      if (!cameraResult.granted || !micResult.granted) {
        Alert.alert(
          'Permissions Required',
          'SnapVault needs Camera and Microphone permissions to function. Please enable them in your device settings.'
        );
      }
    } catch (error) {
      console.error('Permission request failed:', error);
    }
  };

  const toggleFlash = () => {
    setFlashEnabled((prev) => !prev);
  };

  const switchCamera = () => {
    setCameraFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  const handleShutterPress = async () => {
    if (isCapturing || !cameraRef.current) return;

    if (mode === 'photo') {
      setIsCapturing(true);
      try {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.9,
          skipProcessing: false,
        });

        if (photo?.uri) {
          const media = await CaptureHandler.handlePhotoCapture(photo.uri);
          setLastCapture(media);
        }
      } catch (error: any) {
        Alert.alert('Capture Error', error?.message || 'Failed to capture photo');
      } finally {
        setIsCapturing(false);
      }
    } else {
      if (isRecording) {
        // Stop recording
        try {
          cameraRef.current.stopRecording();
        } catch (error: any) {
          Alert.alert('Recording Error', error?.message || 'Failed to stop recording');
          setIsRecording(false);
        }
      } else {
        // Start recording
        try {
          setIsRecording(true);

          const video = await cameraRef.current.recordAsync({
            maxDuration: 300, // 5 minutes max
          });

          if (video?.uri) {
            const media = await CaptureHandler.handleVideoCapture(video.uri);
            setLastCapture(media);
          }
        } catch (error: any) {
          Alert.alert('Recording Failed', error?.message || 'Could not record video');
        } finally {
          setIsRecording(false);
        }
      }
    }
  };

  // Render permission prompt
  if (!cameraPermission?.granted || !micPermission?.granted) {
    return (
      <SafeAreaView style={styles.permissionContainer}>
        <View style={styles.permissionContent}>
          <Text style={styles.permissionEmoji}>📸</Text>
          <Text style={styles.permissionTitle}>Camera Access Required</Text>
          <Text style={styles.permissionDesc}>
            SnapVault needs access to your camera and microphone to capture and secure your media files.
          </Text>
          <TouchableOpacity style={styles.grantButton} onPress={handleRequestPermissions}>
            <Text style={styles.grantButtonText}>Grant Permissions</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.viewfinderContainer}>
        {isFocused && (
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={cameraFacing}
            flash={flashEnabled ? 'on' : 'off'}
            mode={mode === 'photo' ? 'picture' : 'video'}
          />
        )}

        {/* Top Controls Overlay */}
        <View style={styles.topControls}>
          <TouchableOpacity style={styles.iconButton} onPress={() => logout()}>
            <Text style={styles.iconText}>🚪</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={toggleFlash}>
            <Text style={styles.iconText}>{flashEnabled ? '⚡' : '🔌'}</Text>
          </TouchableOpacity>
        </View>

        {/* Capture Mode Toggle Overlay */}
        <View style={styles.modeToggleContainer}>
          <TouchableOpacity
            style={[styles.modeOption, mode === 'photo' && styles.modeOptionActive]}
            onPress={() => !isRecording && setMode('photo')}
          >
            <Text style={[styles.modeOptionText, mode === 'photo' && styles.modeOptionTextActive]}>
              PHOTO
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeOption, mode === 'video' && styles.modeOptionActive]}
            onPress={() => !isRecording && setMode('video')}
          >
            <Text style={[styles.modeOptionText, mode === 'video' && styles.modeOptionTextActive]}>
              VIDEO
            </Text>
          </TouchableOpacity>
        </View>

        {/* Bottom Panel Overlay */}
        <View style={styles.bottomPanel}>
          <TouchableOpacity
            style={styles.galleryPreview}
            onPress={() => !isRecording && navigation.navigate('Gallery')}
            activeOpacity={0.8}
          >
            {lastCapture ? (
              <Image
                source={{ uri: lastCapture.localPath }}
                style={styles.galleryPreviewImage}
              />
            ) : (
              <Text style={styles.galleryPreviewIcon}>🖼️</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.shutterButton,
              mode === 'video' && styles.shutterButtonVideo,
              isRecording && styles.shutterButtonRecording
            ]}
            onPress={handleShutterPress}
            activeOpacity={0.85}
          >
            <View style={[
              styles.shutterInner,
              mode === 'video' && styles.shutterInnerVideo,
              isRecording && styles.shutterInnerRecording
            ]} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconButton}
            onPress={switchCamera}
            disabled={isRecording}
          >
            <Text style={styles.iconText}>🔄</Text>
          </TouchableOpacity>
        </View>

        {/* Recording Duration Indicator */}
        {isRecording && (
          <View style={styles.recordingIndicator}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>REC</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  permissionContent: {
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  permissionEmoji: {
    fontSize: 64,
    marginBottom: 24,
  },
  permissionTitle: {
    ...TYPOGRAPHY.h2,
    fontSize: 22,
    marginBottom: 12,
    textAlign: 'center',
  },
  permissionDesc: {
    ...TYPOGRAPHY.bodyMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 32,
  },
  grantButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 24,
  },
  grantButtonText: {
    ...TYPOGRAPHY.button,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...TYPOGRAPHY.caption,
    marginTop: 12,
  },
  viewfinderContainer: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  topControls: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  modeToggleContainer: {
    position: 'absolute',
    bottom: 120,
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    padding: 4,
    zIndex: 10,
  },
  modeOption: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
  modeOptionActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  modeOptionText: {
    ...TYPOGRAPHY.caption,
    color: '#9E9AA9',
    fontWeight: '700',
  },
  modeOptionTextActive: {
    color: '#FFF',
  },
  bottomPanel: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: {
    fontSize: 20,
    color: '#FFF',
  },
  galleryPreview: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
    overflow: 'hidden',
  },
  galleryPreviewIcon: {
    fontSize: 24,
  },
  galleryPreviewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  shutterButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  shutterButtonVideo: {
    borderColor: COLORS.status.failed,
  },
  shutterButtonRecording: {
    borderColor: '#FFF',
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFF',
  },
  shutterInnerVideo: {
    backgroundColor: COLORS.status.failed,
  },
  shutterInnerRecording: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: COLORS.status.failed,
  },
  recordingIndicator: {
    position: 'absolute',
    top: 25,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 0, 110, 0.25)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    zIndex: 10,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.status.failed,
    marginRight: 6,
  },
  recordingText: {
    ...TYPOGRAPHY.caption,
    color: '#FFF',
    fontWeight: '700',
  },
});
