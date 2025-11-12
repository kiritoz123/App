import React, { useEffect, useRef, useState } from 'react';
import {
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
}

const ChatBot: React.FC = () => {
  const [open, setOpen] = useState<boolean>(false);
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

  useEffect(() => {
    // scroll to bottom khi mở cửa sổ
    if (open) {
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 50);
    }
  }, [open]);

  useEffect(() => {
    // scroll khi có message mới
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
  }, [messages]);

  const toggleOpen = () => {
    setOpen((v) => !v);
  };

  const sendMessage = () => {
    const text = input.trim();
    if (!text) return;
    const newMsg: Message = {
      id: `user-${Date.now()}`,
      text,
      from: 'user',
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, newMsg]);
    setInput('');
    Keyboard.dismiss();

    // fake bot reply
    setTimeout(() => {
      const reply: Message = {
        id: `bot-${Date.now()}`,
        text: generateBotReply(text),
        from: 'bot',
        createdAt: Date.now(),
      };
      setMessages((prev) => [...prev, reply]);
    }, 700);
  };

  const generateBotReply = (userText: string) => {
    // placeholder trả lời tự động, bạn có thể tích hợp API ở đây
    if (/xin chào|hi|hello/i.test(userText)) {
      return 'Chào bạn! Mình có thể giúp gì cho bạn hôm nay?';
    }
    if (/hẹn|lịch/i.test(userText)) {
      return 'Bạn muốn xem lịch nào?';
    }
    return `Bạn đã gửi: "${userText}". (Đây là phản hồi mẫu — tích hợp backend để thông minh hơn)`;
  };

  if (!open) {
    // FIXED: Only show fab when closed
    return (
      <View style={styles.fabContainer} pointerEvents="box-none">
        <TouchableOpacity style={styles.fab} onPress={toggleOpen}>
          <Text style={styles.fabIcon}>💬</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <>
      {/* Chat panel - FIXED: Fixed height without animation */}
      <View
        style={[
          styles.panelContainer,
          {
            height: 420,
            opacity: 1,
          },
        ]}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.panelInner}
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Trợ lý</Text>
            <Pressable onPress={toggleOpen} style={styles.closeBtn}>
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          <ScrollView
            ref={(r) => (scrollRef.current = r)}
            style={styles.messagesContainer}
            contentContainerStyle={styles.messagesContent}
          >
            {messages.map((m) => (
              <View
                key={m.id}
                style={[
                  styles.messageBubble,
                  m.from === 'user' ? styles.userBubble : styles.botBubble,
                ]}
              >
                <Text style={m.from === 'user' ? styles.userText : styles.botText}>
                  {m.text}
                </Text>
                <Text style={styles.timeText}>
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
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
            <TouchableOpacity style={styles.sendBtn} onPress={sendMessage}>
              <Text style={styles.sendText}>Gửi</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>

      {/* Floating button - hidden when open */}
      <View style={styles.fabContainer} pointerEvents="box-none">
        <TouchableOpacity style={styles.fab} onPress={toggleOpen}>
          <Text style={styles.fabIcon}>💬</Text>
        </TouchableOpacity>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  panelContainer: {
    position: 'absolute',
    right: 16,
    bottom: 90, // đặt cao hơn TabBar (tùy chỉnh nếu TabBar cao hơn)
    width: 320,
    borderRadius: 12,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
    zIndex: 999,
  },
  panelInner: {
    flex: 1,
  },
  header: {
    height: 48,
    backgroundColor: '#4f46e5',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    color: '#fff',
    fontWeight: '600',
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
    paddingHorizontal: 10,
    backgroundColor: '#f7f7fb',
  },
  messagesContent: {
    paddingVertical: 10,
  },
  messageBubble: {
    maxWidth: '80%',
    marginBottom: 10,
    padding: 8,
    borderRadius: 10,
  },
  userBubble: {
    backgroundColor: '#2563eb',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  botBubble: {
    backgroundColor: '#e5e7eb',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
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
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  inputRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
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
    backgroundColor: '#10b981',
    borderRadius: 8,
  },
  sendText: {
    color: '#fff',
    fontWeight: '600',
  },
  fabContainer: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    zIndex: 1000,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 6,
  },
  fabIcon: {
    color: '#fff',
    fontSize: 22,
  },
});

export default ChatBot;