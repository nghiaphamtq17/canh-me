import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type {NotificationSoundType} from '../domain/types';

export function SettingSwitchRow({
  title,
  value,
  onValueChange,
  info = false,
  titleStyle,
}: {
  title: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  info?: boolean;
  titleStyle?: object;
}) {
  return (
    <View style={styles.settingRow}>
      <View style={styles.settingTitleRow}>
        <Text style={[styles.settingTitle, titleStyle]}>{title}</Text>
        {info ? <Text style={styles.infoIcon}>i</Text> : null}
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
      title: 'Chuông mặc định của app',
      desc: 'Dùng âm thanh đã lưu sẵn trong app.',
    },
    {value: 'beep', title: 'Bíp', desc: 'Âm bíp ngắn, dễ nhận biết.'},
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
      onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={styles.soundSelectSheet}
          onPress={event => event.stopPropagation()}>
          <Text style={styles.soundSelectTitle}>Chọn chuông thông báo cuốc</Text>
          <Text style={styles.soundSelectDesc}>
            Chuông này chỉ dùng khi có cuốc mới.
          </Text>
          {options.map(option => {
            const active = option.value === selected;
            return (
              <Pressable
                key={option.value}
                style={[
                  styles.soundOption,
                  active && styles.soundOptionActive,
                ]}
                onPress={() => onSelect(option.value)}>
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
        {Array.from({length: count}).map((_, index) => (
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
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.keywordEditor}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#777d8d"
        style={styles.keywordInput}
        multiline
      />
      <View style={styles.keywordButtons}>
        <Pressable style={styles.roundAction}>
          <Text style={styles.roundActionText}>＋</Text>
        </Pressable>
        <Pressable style={styles.roundAction}>
          <Text style={styles.roundActionText}>▣</Text>
        </Pressable>
        <Pressable style={styles.roundAction}>
          <Text style={styles.roundActionText}>☷</Text>
        </Pressable>
      </View>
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
  settingTitle: {color: '#e3e3e8', fontSize: 19, flexShrink: 1},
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
  valueRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  settingValue: {color: '#4397df', fontSize: 18},
  chevron: {color: '#e1e1e1', fontSize: 42, lineHeight: 42},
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
  soundSelectDesc: {color: '#9ba1ad', fontSize: 15, marginBottom: 8},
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
  soundOptionTextWrap: {flex: 1, gap: 4},
  soundOptionTitle: {color: '#f5f7fb', fontSize: 17, fontWeight: '900'},
  soundOptionDesc: {color: '#8f96a4', fontSize: 13, lineHeight: 18},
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
  uploadSoundButtonText: {color: '#fff', fontSize: 17, fontWeight: '900'},
  soundCancelButton: {
    minHeight: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a2d34',
  },
  soundCancelButtonText: {color: '#e3e3e8', fontSize: 16, fontWeight: '800'},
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
  dotActive: {backgroundColor: '#1fa2ff'},
  dotThumb: {width: 34, height: 34, borderRadius: 17, marginBottom: -18},
  sliderValue: {width: 48, textAlign: 'right', color: '#e3e3e8', fontSize: 20},
  keywordEditor: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  keywordInput: {
    flex: 1,
    minHeight: 44,
    color: '#e3e3e8',
    fontSize: 17,
    paddingVertical: 8,
  },
  keywordButtons: {flexDirection: 'row', gap: 10},
  roundAction: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f1f3f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundActionText: {color: '#168fe4', fontSize: 22, fontWeight: '900'},
});
