import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

interface Message {
  id: string;
  text: string;
  from: 'user' | 'bot';
  createdAt: number;
  isLoading?: boolean;
}

const API_URL = 'https://7c9c4bf2554a.ngrok-free.app/chat';

interface ChatBotProps {
  primaryColor?: string;
  panelBottomOffset?: number; // Panel sẽ bám cách đáy bao nhiêu px (đặt trên TabBar)
  tabBottomOffset?: number; // Thanh mỏng sẽ bám cách đáy bao nhiêu px (thường là 24)
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PANEL_WIDTH = Math.min(360, Math.round(SCREEN_WIDTH * 0.86));
const PANEL_HEIGHT = 420;

/*
 Behavior:
 - Collapsed: only a thin vertical tab (small bar) sticks to the right bottom (tabBottomOffset).
 - Tap thin bar -> it pulls out a circular chat icon.
 - Tap chat icon -> chat panel is mounted and slides in from the right, anchored above the TabBar (panelBottomOffset).
 - Close panel -> panel slides out, icon hides back, then returns to thin bar.
*/

const ChatBot: React.FC<ChatBotProps> = ({
  primaryColor = '#4f46e5',
  panelBottomOffset = 90,
  tabBottomOffset = 24,
}) => {
  // 0 = collapsed thin bar, 1 = icon revealed, 2 = panel open
  const [stage, setStage] = useState<number>(0);
  const [showPanel, setShowPanel] = useState<boolean>(false); // panel not rendered until true
  const [input, setInput] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'bot-1',
      text: 'Xin chào! Mình là trợ lý. Bạn cần giúp gì?',
      from: 'bot',
      createdAt: Date.now(),
    },
  ]);

  const scrollRef = useRef<ScrollView | null>(null);

  // animation values:
  // revealAnim: 0 = icon hidden, 1 = icon fully pulled out
  const revealAnim = useRef(new Animated.Value(0)).current;
  // panelX: PANEL_WIDTH (offscreen) -> 0 (onscreen)
  const panelX = useRef(new Animated.Value(PANEL_WIDTH)).current;

  useEffect(() => {
    if (stage === 2 && showPanel) {
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 80);
    }
  }, [messages, stage, showPanel]);

  const pullOutIcon = () => {
    Animated.timing(revealAnim, {
      toValue: 1,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => setStage(1));
  };

  const hideIcon = (cb?: () => void) => {
    Animated.timing(revealAnim, {
      toValue: 0,
      duration: 260,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setStage(0);
      if (cb) cb();
    });
  };

  const openPanel = () => {
    // mount panel first so animation has a node to animate
    setShowPanel(true);
    // ensure panel is mounted then animate
    requestAnimationFrame(() => {
      setStage(2);
      panelX.setValue(PANEL_WIDTH);
      Animated.parallel([
        Animated.timing(panelX, {
          toValue: 0,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(revealAnim, {
          toValue: 0.7, // slight visual tuck while panel open
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  const closePanel = () => {
    Keyboard.dismiss();
    Animated.parallel([
      Animated.timing(panelX, {
        toValue: PANEL_WIDTH,
        duration: 320,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(revealAnim, {
        toValue: 0,
        duration: 260,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      // unmount panel after animation completes
      setShowPanel(false);
      setStage(0);
    });
  };

  const onPressThinBar = () => {
    if (stage === 0) {
      pullOutIcon();
      return;
    }
    if (stage === 1) {
      // hide icon back to thin bar
      hideIcon();
      return;
    }
    if (stage === 2) {
      // if panel somehow open and user tapped thin bar, close panel
      closePanel();
      return;
    }
  };

  const onPressIcon = () => {
    if (stage === 1) {
      openPanel();
      return;
    }
    if (stage === 2) {
      closePanel();
      return;
    }
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text) return;
    
    // Add user message
    const newMsg: Message = {
      id: `user-${Date.now()}`,
      text,
      from: 'user',
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, newMsg]);
    setInput('');
    Keyboard.dismiss();

    // Add loading message
    const loadingId = `bot-loading-${Date.now()}`;
    const loadingMsg: Message = {
      id: loadingId,
      text: '...',
      from: 'bot',
      createdAt: Date.now(),
      isLoading: true,
    };
    setMessages((prev) => [...prev, loadingMsg]);

    try {
      // Call API
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q: text }),
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const data = await response.json();
      const answer = data.answer || 'Xin lỗi, mình không nhận được câu trả lời.';

      // Replace loading message with actual response
      setMessages((prev) => 
        prev.map((msg) => 
          msg.id === loadingId 
            ? { ...msg, text: answer, isLoading: false }
            : msg
        )
      );
    } catch (error) {
      console.error('Chat API error:', error);
      
      // Error responses - random natural reply
      const errorReplies = [
        'Ơ, có vẻ mình bị lỗi rồi. Bạn thử hỏi lại được không?',
        'Xin lỗi nha, mình đang bị lag một chút. Hỏi lại câu khác đi bạn!',
        'Dạ, mình không kết nối được với server. Thử lại sau nhé!',
        'Ối, có lỗi xảy ra rồi. Bạn thử refresh lại xem sao?',
        'Hmm, mình đang gặp chút vấn đề kỹ thuật. Bạn chờ một lát nhé!',
      ];
      const randomError = errorReplies[Math.floor(Math.random() * errorReplies.length)];

      setMessages((prev) => 
        prev.map((msg) => 
          msg.id === loadingId 
            ? { ...msg, text: randomError, isLoading: false }
            : msg
        )
      );
    }
  };

  // animated styles for thin bar -> icon pull effect
  const iconTranslateX = revealAnim.interpolate({
    inputRange: [0, 1],
    // icon is initially off-screen to the right by 56px, then slides left into place
    outputRange: [56, 0],
  });
  const iconOpacity = revealAnim.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 0.6, 1],
  });
  const arrowTranslateX = revealAnim.interpolate({
    inputRange: [0, 1],
    // arrow slides left slightly as icon appears
    outputRange: [0, -18],
  });
  const arrowOpacity = revealAnim.interpolate({
    inputRange: [0, 0.8, 1],
    outputRange: [1, 0.5, 0],
  });

  const panelStyle = { transform: [{ translateX: panelX }] };

  return (
    <>
      {/* Panel is only mounted when showPanel is true, anchored above TabBar using panelBottomOffset */}
      {showPanel && (
        <Animated.View
          style={[
            styles.panelContainer,
            panelStyle,
            { width: PANEL_WIDTH, height: PANEL_HEIGHT, right: 8, bottom: panelBottomOffset },
          ]}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.panelInner}>
            <View style={[styles.header, { backgroundColor: primaryColor }]}>
              <Text style={styles.headerTitle}>Trợ lý</Text>
              <Pressable onPress={closePanel} style={styles.closeBtn}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <ScrollView
              ref={(r) => (scrollRef.current = r)}
              style={styles.messagesContainer}
              contentContainerStyle={styles.messagesContent}
            >
              {messages.map((m) => (
                <View key={m.id} style={[styles.messageBubble, m.from === 'user' ? styles.userBubble : styles.botBubble]}>
                  <Text style={m.from === 'user' ? styles.userText : styles.botText}>
                    {m.isLoading ? '...' : m.text}
                  </Text>
                  {!m.isLoading && (
                    <Text style={styles.timeText}>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  )}
                </View>
              ))}
            </ScrollView>

            <View style={styles.inputRow}>
              <TextInput
                placeholder="Gõ tin nhắn..."
                value={input}
                onChangeText={setInput}
                style={styles.input}
                onSubmitEditing={sendMessage}
                returnKeyType="send"
              />
              <TouchableOpacity style={[styles.sendBtn, { backgroundColor: primaryColor }]} onPress={sendMessage}>
                <Text style={styles.sendText}>Gửi</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Animated.View>
      )}

      {/* Right-edge thin bar and pulled icon; both anchored to bottom (tabBottomOffset) */}
      <View pointerEvents="box-none" style={[styles.rightWrapper, { right: 8, bottom: tabBottomOffset }]}>
        {/* Thin vertical bar (collapsed). Very narrow so it won't cover blog content */}
        <Animated.View
          pointerEvents={stage === 0 ? 'auto' : 'none'}
          style={[
            styles.thinBar,
            {
              transform: [{ translateX: arrowTranslateX }],
              opacity: arrowOpacity,
            },
          ]}
        >
          <Pressable onPress={onPressThinBar} style={styles.fullFlex} android_ripple={{ color: 'rgba(0,0,0,0.06)' }}>
            <Text style={styles.thinBarText}>⋯</Text>
          </Pressable>
        </Animated.View>

        {/* Pulled chat icon (slides out when thinBar pressed) */}
        <Animated.View
          pointerEvents={stage === 1 ? 'auto' : 'none'}
          style={[
            styles.pulledIconWrap,
            {
              transform: [{ translateX: iconTranslateX }],
              opacity: iconOpacity,
              backgroundColor: primaryColor,
            },
          ]}
        >
          <Pressable onPress={onPressIcon} style={styles.fullFlex} android_ripple={{ color: 'rgba(255,255,255,0.12)' }}>
            <Text style={styles.iconText}>💬</Text>
          </Pressable>
        </Animated.View>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  panelContainer: {
    position: 'absolute',
    borderRadius: 12,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 14,
    overflow: 'hidden',
    zIndex: 2000,
  },
  panelInner: {
    flex: 1,
  },
  header: {
    height: 52,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#fff',
    fontSize: 22,
    lineHeight: 22,
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 12,
    backgroundColor: '#f7f7fb',
  },
  messagesContent: {
    paddingVertical: 12,
  },
  messageBubble: {
    maxWidth: '80%',
    marginBottom: 10,
    padding: 10,
    borderRadius: 12,
  },
  userBubble: {
    backgroundColor: '#2563eb',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 6,
  },
  botBubble: {
    backgroundColor: '#e5e7eb',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 6,
  },
  userText: {
    color: '#fff',
  },
  botText: {
    color: '#111827',
  },
  timeText: {
    fontSize: 10,
    color: '#6b7280',
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  inputRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: '#e6e6e6',
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    height: 40,
    paddingHorizontal: 12,
    backgroundColor: '#f3f4f6',
    borderRadius: 20,
    marginRight: 8,
  },
  sendBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  sendText: {
    color: '#fff',
    fontWeight: '600',
  },

  // right-edge container
  rightWrapper: {
    position: 'absolute',
    width: 80,
    height: 72,
    zIndex: 3000,
    alignItems: 'flex-end',
    justifyContent: 'center',
    overflow: 'visible',
  },

  // thin bar (collapsed)
  thinBar: {
    position: 'absolute',
    right: 0,
    width: 18,
    height: 56,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
    elevation: 4,
  },
  thinBarText: {
    fontSize: 14,
    color: '#111827',
    transform: [{ rotate: '90deg' }],
  },

  // pulled icon
  pulledIconWrap: {
    position: 'absolute',
    right: 8,
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 8,
  },
  iconText: {
    fontSize: 22,
    color: '#fff',
  },

  fullFlex: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ChatBot;