import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { RootStackParamList } from '../navigation/types';
import { Screen, TopBar } from '../components/ui';
import { Send } from '../components/Icon';
import { colors } from '../theme';
import { jobsRepository } from '../data/jobsRepository';
import { ChatMessage } from '../data/fixtures';
import { useI18n } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'>;
const POLL_MS = 2000;

export default function ChatScreen({ navigation }: Props) {
  const { t, isRTL } = useI18n();
  const [mechanicName, setMechanicName] = useState('Chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    jobsRepository.getMatchedMechanic().then((m) => m && setMechanicName(m.name));
  }, []);

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      const msgs = await jobsRepository.getChatMessages();
      if (!stopped) setMessages(msgs);
    };
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, []);

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    await jobsRepository.sendChatMessage(text);
    const msgs = await jobsRepository.getChatMessages();
    setMessages(msgs);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <Screen navigation={navigation}>
      <TopBar title={mechanicName} onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
        >
          {messages.map((m, i) => (
            <View key={i} style={[styles.bubble, m.from === 'me' ? styles.bubbleMe : styles.bubbleThem]}>
              <Text style={m.from === 'me' ? styles.bubbleTextMe : styles.bubbleTextThem}>{m.text}</Text>
            </View>
          ))}
        </ScrollView>
        <View style={[styles.inputBar, isRTL && styles.rowReverse]}>
          <TextInput
            style={[styles.field, { textAlign: isRTL ? 'right' : 'left' }]}
            placeholder={t('chat.placeholder')}
            placeholderTextColor={colors.muted}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={send}
            returnKeyType="send"
          />
          <Pressable style={[styles.iconBtn, styles.sendBtn]} onPress={send}>
            <Send size={16} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowReverse: { flexDirection: 'row-reverse' },
  scroll: { paddingHorizontal: 20, paddingBottom: 20, paddingTop: 12, gap: 10 },
  bubble: { maxWidth: '75%', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderColor: colors.ink },
  bubbleThem: { alignSelf: 'flex-start', backgroundColor: colors.panel, borderBottomLeftRadius: 4 },
  bubbleMe: { alignSelf: 'flex-end', backgroundColor: colors.accent, borderBottomRightRadius: 4 },
  bubbleTextThem: { fontSize: 14, color: colors.ink },
  bubbleTextMe: { fontSize: 14, color: '#fff' },
  inputBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16, borderTopWidth: 2, borderColor: colors.panelLine },
  field: { flex: 1, height: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.panelLine, backgroundColor: '#fff', paddingHorizontal: 16, color: colors.ink, fontSize: 14 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  sendBtn: { backgroundColor: colors.accent },
});
