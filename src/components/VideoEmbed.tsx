import React from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

const VideoEmbed: React.FC<{ url: string; height?: number }> = ({ url, height = 220 }) => {
  // Expect url to be an embeddable URL like: https://www.youtube.com/embed/VIDEO_ID
  return (
    <View style={{ height }}>
      <WebView
        source={{ uri: url }}
        style={styles.web}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  web: { flex: 1, borderRadius: 12, overflow: 'hidden' },
});

export default VideoEmbed;