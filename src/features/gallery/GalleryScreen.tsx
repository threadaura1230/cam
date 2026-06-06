import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  FlatList, 
  Image, 
  Modal, 
  Alert, 
  Dimensions, 
  ActivityIndicator, 
  RefreshControl 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS, TYPOGRAPHY } from '../../core/theme/theme';
import { useGalleryStore } from '../../store/galleryStore';
import { MediaItem } from '../../models/types';

const { width } = Dimensions.get('window');
const COLUMN_WIDTH = width / 3 - 6;

export default function GalleryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const isFocused = useIsFocused();
  
  const { mediaItems, isLoading, loadMedia, deleteMedia, retryUpload } = useGalleryStore();
  const [refreshing, setRefreshing] = useState(false);

  // Selected item states for preview and actions
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);
  const [actionItem, setActionItem] = useState<MediaItem | null>(null);

  useEffect(() => {
    if (isFocused) {
      loadMedia();
    }
  }, [isFocused]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMedia();
    setRefreshing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'synced': return COLORS.status.synced;
      case 'syncing': return COLORS.status.syncing;
      case 'pending': return COLORS.status.pending;
      case 'failed': return COLORS.status.failed;
      default: return COLORS.textMuted;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'synced': return '☁️ Synced';
      case 'syncing': return '⏳ Syncing';
      case 'pending': return '🕒 Queued';
      case 'failed': return '⚠️ Failed';
      default: return '';
    }
  };

  const handleLongPress = (item: MediaItem) => {
    setActionItem(item);
  };

  const handleDelete = (item: MediaItem) => {
    Alert.alert(
      'Delete Media',
      'Are you sure you want to permanently delete this media from the vault and device storage?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await deleteMedia(item, true);
              setActionItem(null);
            } catch (err) {
              Alert.alert('Delete Failed', 'Could not delete the file.');
            }
          } 
        }
      ]
    );
  };

  const handleRetry = async (item: MediaItem) => {
    await retryUpload(item.id);
    setActionItem(null);
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header bar */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>← Camera</Text>
        </TouchableOpacity>
        <Text style={styles.title}>SnapVault</Text>
        <View style={{ width: 68 }} /> {/* Spacer */}
      </View>

      {mediaItems.length === 0 && !isLoading ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📷</Text>
          <Text style={styles.emptyTitle}>Vault is Empty</Text>
          <Text style={styles.emptyDesc}>Captures will appear here automatically.</Text>
        </View>
      ) : (
        <FlatList
          data={mediaItems}
          keyExtractor={(item) => item.id}
          numColumns={3}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.primary}
            />
          }
          renderItem={({ item }) => {
            const isVideo = item.type === 'video';
            return (
              <TouchableOpacity
                style={styles.gridItem}
                activeOpacity={0.85}
                onPress={() => setSelectedItem(item)}
                onLongPress={() => handleLongPress(item)}
              >
                <Image 
                  source={{ uri: `file://${item.localPath}` }} 
                  style={styles.thumbnail}
                />
                
                {/* Video label overlay */}
                {isVideo && (
                  <View style={styles.videoOverlay}>
                    <Text style={styles.videoPlayIcon}>▶️</Text>
                  </View>
                )}

                {/* Status indicator dot/badge */}
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.syncStatus) }]}>
                  {item.syncStatus === 'syncing' ? (
                    <ActivityIndicator size="small" color="#FFF" style={styles.spinner} />
                  ) : (
                    <Text style={styles.statusBadgeText}>
                      {item.syncStatus === 'synced' ? '✓' : item.syncStatus === 'failed' ? '!' : '…'}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* FULL SCREEN PREVIEW MODAL */}
      <Modal visible={!!selectedItem} transparent={true} animationType="fade">
        <View style={styles.previewContainer}>
          <TouchableOpacity 
            style={styles.previewCloseButton} 
            onPress={() => setSelectedItem(null)}
          >
            <Text style={styles.previewCloseText}>✕ Close</Text>
          </TouchableOpacity>

          {selectedItem && (
            <View style={styles.previewContent}>
              <Image 
                source={{ uri: `file://${selectedItem.localPath}` }} 
                style={styles.previewImage}
                resizeMode="contain"
              />
              
              <View style={styles.metadataCard}>
                <Text style={styles.metadataName} numberOfLines={1}>
                  {selectedItem.localPath.split('/').pop()}
                </Text>
                <Text style={styles.metadataDetail}>
                  Type: {selectedItem.type === 'photo' ? 'Photo' : 'Compressed Video'}
                </Text>
                <Text style={styles.metadataDetail}>
                  Size: {formatSize(selectedItem.fileSize)}
                </Text>
                <Text style={styles.metadataDetail}>
                  Sync: {getStatusLabel(selectedItem.syncStatus)}
                </Text>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* ITEM ACTIONS SHEET MODAL */}
      <Modal visible={!!actionItem} transparent={true} animationType="slide">
        <TouchableOpacity 
          style={styles.actionsBackdrop} 
          activeOpacity={1} 
          onPress={() => setActionItem(null)}
        >
          <View style={styles.actionsCard}>
            <Text style={styles.actionsTitle}>Media Actions</Text>
            
            {actionItem && (
              <>
                <Text style={styles.actionsSubtitle} numberOfLines={1}>
                  {actionItem.localPath.split('/').pop()}
                </Text>

                {(actionItem.syncStatus === 'failed' || actionItem.syncStatus === 'pending') && (
                  <TouchableOpacity 
                    style={styles.actionButton} 
                    onPress={() => handleRetry(actionItem)}
                  >
                    <Text style={styles.actionButtonText}>🔄 Retry Sync Queue</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity 
                  style={[styles.actionButton, styles.deleteActionButton]} 
                  onPress={() => handleDelete(actionItem)}
                >
                  <Text style={[styles.actionButtonText, styles.deleteActionText]}>
                    🗑️ Delete from Vault
                  </Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity 
              style={styles.cancelActionButton} 
              onPress={() => setActionItem(null)}
            >
              <Text style={styles.cancelActionText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 56,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  backButton: {
    paddingVertical: 8,
  },
  backButtonText: {
    ...TYPOGRAPHY.body,
    color: COLORS.primary,
    fontWeight: '600',
  },
  title: {
    ...TYPOGRAPHY.h2,
    fontSize: 18,
    letterSpacing: 0.5,
  },
  listContainer: {
    padding: 3,
  },
  gridItem: {
    margin: 3,
    width: COLUMN_WIDTH,
    height: COLUMN_WIDTH,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  videoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoPlayIcon: {
    fontSize: 24,
  },
  statusBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },
  statusBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '900',
  },
  spinner: {
    transform: [{ scale: 0.7 }],
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h2,
    marginBottom: 8,
  },
  emptyDesc: {
    ...TYPOGRAPHY.bodyMuted,
    textAlign: 'center',
  },
  
  // Preview Screen styles
  previewContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewCloseButton: {
    position: 'absolute',
    top: 48,
    right: 24,
    padding: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    zIndex: 10,
  },
  previewCloseText: {
    ...TYPOGRAPHY.caption,
    color: '#FFF',
    fontSize: 14,
  },
  previewContent: {
    width: '100%',
    height: '80%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: '70%',
  },
  metadataCard: {
    width: '90%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metadataName: {
    ...TYPOGRAPHY.body,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  metadataDetail: {
    ...TYPOGRAPHY.bodyMuted,
    marginTop: 4,
    fontSize: 13,
  },

  // Actions Sheet styles
  actionsBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  actionsCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  actionsTitle: {
    ...TYPOGRAPHY.h2,
    fontSize: 20,
    marginBottom: 4,
  },
  actionsSubtitle: {
    ...TYPOGRAPHY.bodyMuted,
    fontSize: 14,
    marginBottom: 24,
  },
  actionButton: {
    backgroundColor: COLORS.surfaceElevated,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionButtonText: {
    ...TYPOGRAPHY.button,
    fontSize: 15,
  },
  deleteActionButton: {
    backgroundColor: 'rgba(255,0,110,0.1)',
    borderColor: 'rgba(255,0,110,0.3)',
  },
  deleteActionText: {
    color: COLORS.status.failed,
  },
  cancelActionButton: {
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  cancelActionText: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
});
