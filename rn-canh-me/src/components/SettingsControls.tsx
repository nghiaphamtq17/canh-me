import React from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NotificationSoundType } from '../domain/types';

export function SettingSwitchRow({
  title,
  value,
  onValueChange,
  info = false,
  infoText,
  titleStyle,
}: {
  title: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  info?: boolean;
  infoText?: string;
  titleStyle?: object;
}) {
  return (
    <View style={styles.settingRow}>
      <View style={styles.settingTitleRow}>
        <Text style={[styles.settingTitle, titleStyle]}>{title}</Text>
        {info ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title} info`}
            hitSlop={8}
            onPress={() =>
              Alert.alert(
                title,
                infoText ||
                  'Tùy chọn này ảnh hưởng đến cách app xử lý thông báo.',
              )
            }
          >
            <Text style={styles.infoIcon}>i</Text>
          </Pressable>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
}

export function ValueSettingRow({
  title,
  value,
  onPress,
}: {
  title: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.settingRow} onPress={onPress}>
      <Text style={styles.settingTitle}>{title}</Text>
      <View style={styles.valueRow}>
        <Text style={styles.settingValue}>{value}</Text>
        <Text style={styles.chevron}>›</Text>
      </View>
    </Pressable>
  );
}

export function SoundSelectModal({
  visible,
  selected,
  customFileName,
  onSelect,
  onUpload,
  onClose,
}: {
  visible: boolean;
  selected: NotificationSoundType;
  customFileName: string;
  onSelect: (value: NotificationSoundType) => void;
  onUpload: () => void;
  onClose: () => void;
}) {
  const options: Array<{
    value: NotificationSoundType;
    title: string;
    desc: string;
  }> = [
    {
      value: 'default',
      title: 'Mặc định',
      desc: 'Dùng âm thanh đã lưu sẵn trong app.',
    },
    { value: 'beep', title: 'Bíp', desc: 'Âm bíp ngắn, dễ nhận biết.' },
    {
      value: 'silent',
      title: 'Tắt âm',
      desc: 'Chỉ hiện thông báo, không phát chuông.',
    },
    {
      value: 'custom',
      title: 'File âm thanh riêng',
      desc: customFileName || 'Tải lên file .caf, .aiff hoặc .wav.',
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={styles.soundSelectSheet}
          onPress={event => event.stopPropagation()}
        >
          <Text style={styles.soundSelectTitle}>
            Chọn chuông thông báo tin
          </Text>
          <Text style={styles.soundSelectDesc}>
            Chuông này chỉ dùng khi có tin mới.
          </Text>
          {options.map(option => {
            const active = option.value === selected;
            return (
              <Pressable
                key={option.value}
                style={[styles.soundOption, active && styles.soundOptionActive]}
                onPress={() => onSelect(option.value)}
              >
                <View style={styles.soundOptionTextWrap}>
                  <Text style={styles.soundOptionTitle}>{option.title}</Text>
                  <Text style={styles.soundOptionDesc}>{option.desc}</Text>
                </View>
                <Text style={styles.soundOptionCheck}>{active ? '✓' : ''}</Text>
              </Pressable>
            );
          })}
          <Pressable style={styles.uploadSoundButton} onPress={onUpload}>
            <Text style={styles.uploadSoundButtonText}>Tải lên âm thanh</Text>
          </Pressable>
          <Pressable style={styles.soundCancelButton} onPress={onClose}>
            <Text style={styles.soundCancelButtonText}>Đóng</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function DotSlider({
  value,
  min,
  max,
  step,
  label,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  onChange: (value: number) => void;
}) {
  const count = Math.round((max - min) / step) + 1;
  const activeIndex = Math.round((value - min) / step);
  return (
    <View style={styles.dotSliderRow}>
      <View style={styles.dotTrack}>
        {Array.from({ length: count }).map((_, index) => (
          <Pressable
            key={index}
            style={[
              styles.dot,
              index <= activeIndex && styles.dotActive,
              index === activeIndex && styles.dotThumb,
            ]}
            onPress={() => onChange(Number((min + index * step).toFixed(2)))}
          />
        ))}
      </View>
      <Text style={styles.sliderValue}>{label}</Text>
    </View>
  );
}

export function KeywordEditor({
  title,
  infoText,
  value,
  onChangeText,
  placeholder,
}: {
  title: string;
  infoText: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = React.useState('');
  const [editingIndex, setEditingIndex] = React.useState<number | null>(null);
  const keywords = React.useMemo(
    () =>
      value
        .split(',')
        .map(item => item.trim())
        .filter(Boolean),
    [value],
  );

  function saveKeywords(nextKeywords: string[]) {
    onChangeText(nextKeywords.join(', '));
  }

  function commitDraft() {
    const keyword = draft.trim();
    if (!keyword) return;

    const nextKeywords = [...keywords];
    if (editingIndex === null) {
      if (
        !nextKeywords.some(item => item.toLowerCase() === keyword.toLowerCase())
      ) {
        nextKeywords.push(keyword);
      }
    } else {
      nextKeywords[editingIndex] = keyword;
    }

    saveKeywords(nextKeywords);
    setDraft('');
    setEditingIndex(null);
  }

  function editKeyword(index: number) {
    setDraft(keywords[index]);
    setEditingIndex(index);
  }

  function removeKeyword(index: number) {
    saveKeywords(keywords.filter((_, itemIndex) => itemIndex !== index));
    if (editingIndex === index) {
      setDraft('');
      setEditingIndex(null);
    }
  }

  return (
    <View style={styles.keywordEditor}>
      <View style={styles.keywordHeader}>
        <Text style={styles.keywordTitle}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title} info`}
          hitSlop={8}
          onPress={() => Alert.alert(title, infoText)}
        >
          <Text style={styles.infoIcon}>i</Text>
        </Pressable>
      </View>

      <View style={styles.keywordInputRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={placeholder}
          placeholderTextColor="#777d8d"
          style={styles.keywordInput}
          returnKeyType="done"
          onSubmitEditing={commitDraft}
        />
        <Pressable
          style={styles.keywordAction}
          accessibilityRole="button"
          accessibilityLabel={
            editingIndex === null ? 'Thêm từ khóa' : 'Lưu từ khóa'
          }
          onPress={commitDraft}
        >
          <Text style={styles.keywordActionText}>
            {editingIndex === null ? '+' : '✓'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.keywordChipWrap}>
        {keywords.length === 0 ? (
          <Text style={styles.keywordEmpty}>Chưa có từ khóa.</Text>
        ) : (
          keywords.map((keyword, index) => (
            <View
              key={`${keyword}-${index}`}
              style={[
                styles.keywordChip,
                editingIndex === index && styles.keywordChipEditing,
              ]}
            >
              <Pressable
                style={styles.keywordChipTextButton}
                accessibilityRole="button"
                accessibilityLabel={`Sửa ${keyword}`}
                onPress={() => editKeyword(index)}
              >
                <Text style={styles.keywordChipText}>{keyword}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xóa ${keyword}`}
                hitSlop={8}
                onPress={() => removeKeyword(index)}
              >
                <Text style={styles.keywordRemove}>×</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
      <Text style={styles.keywordHint}>Chạm từ khóa để sửa.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  settingRow: {
    minHeight: 68,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#2d2d31',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  settingTitle: { color: '#e3e3e8', fontSize: 19, flexShrink: 1 },
  infoIcon: {
    color: '#1fa2ff',
    borderColor: '#1fa2ff',
    borderWidth: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 18,
    fontWeight: '900',
  },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  settingValue: { color: '#4397df', fontSize: 18 },
  chevron: { color: '#e1e1e1', fontSize: 42, lineHeight: 42 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  soundSelectSheet: {
    backgroundColor: '#1c1c1f',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#343842',
    padding: 18,
    gap: 10,
  },
  soundSelectTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 2,
  },
  soundSelectDesc: { color: '#9ba1ad', fontSize: 15, marginBottom: 8 },
  soundOption: {
    minHeight: 68,
    borderRadius: 16,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: '#2f333d',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  soundOptionActive: {
    borderColor: '#1fa2ff',
    backgroundColor: '#102235',
  },
  soundOptionTextWrap: { flex: 1, gap: 4 },
  soundOptionTitle: { color: '#f5f7fb', fontSize: 17, fontWeight: '900' },
  soundOptionDesc: { color: '#8f96a4', fontSize: 13, lineHeight: 18 },
  soundOptionCheck: {
    width: 30,
    textAlign: 'center',
    color: '#1fa2ff',
    fontSize: 22,
    fontWeight: '900',
  },
  uploadSoundButton: {
    minHeight: 54,
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: 16,
    backgroundColor: '#1fa2ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadSoundButtonText: { color: '#fff', fontSize: 17, fontWeight: '900' },
  soundCancelButton: {
    minHeight: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a2d34',
  },
  soundCancelButtonText: { color: '#e3e3e8', fontSize: 16, fontWeight: '800' },
  dotSliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 20,
  },
  dotTrack: {
    flex: 1,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 3,
    borderBottomColor: '#101010',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#5c5f66',
    marginBottom: -5,
  },
  dotActive: { backgroundColor: '#1fa2ff' },
  dotThumb: { width: 34, height: 34, borderRadius: 17, marginBottom: -18 },
  sliderValue: {
    width: 48,
    textAlign: 'right',
    color: '#e3e3e8',
    fontSize: 20,
  },
  keywordEditor: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 18,
    gap: 12,
  },
  keywordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  keywordTitle: {
    color: '#e3e3e8',
    fontSize: 17,
    fontWeight: '900',
    flexShrink: 1,
  },
  keywordInputRow: {
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: '#2f333d',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
  },
  keywordInput: {
    flex: 1,
    color: '#e3e3e8',
    fontSize: 16,
    paddingVertical: 8,
  },
  keywordAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1fa2ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keywordActionText: { color: '#fff', fontSize: 22, fontWeight: '900' },
  keywordChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  keywordChip: {
    minHeight: 38,
    maxWidth: '100%',
    borderRadius: 19,
    backgroundColor: '#20242c',
    borderWidth: 1,
    borderColor: '#363c48',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 10,
    gap: 8,
  },
  keywordChipEditing: {
    borderColor: '#1fa2ff',
    backgroundColor: '#102235',
  },
  keywordChipTextButton: { maxWidth: 220 },
  keywordChipText: {
    color: '#f5f7fb',
    fontSize: 15,
    fontWeight: '800',
  },
  keywordRemove: {
    color: '#9da4b2',
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 24,
  },
  keywordEmpty: { color: '#777d8d', fontSize: 14 },
  keywordHint: { color: '#777d8d', fontSize: 12 },
});
