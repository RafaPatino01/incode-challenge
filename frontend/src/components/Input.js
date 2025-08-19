import React from 'react';
import { View, TextInput, Text, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, fontSize } from '../theme/colors';

const Input = ({ 
  label,
  value,
  onChangeText,
  placeholder,
  error,
  keyboardType = 'default',
  style,
  inputStyle,
  ...props 
}) => {
  return (
    <View style={[styles.container, style]}>
      {label && (
        <Text style={styles.label}>{label}</Text>
      )}
      <TextInput
        style={[
          styles.input,
          error && styles.inputError,
          inputStyle
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.dark.fg.subtle}
        keyboardType={keyboardType}
        selectionColor={colors.dark.accent.emphasis}
        {...props}
      />
      {error && (
        <Text style={styles.errorText}>{error}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: spacing.xs,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.dark.fg.default,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.dark.bg.default,
    borderColor: colors.dark.border.default,
    borderWidth: 1,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: fontSize.md,
    color: colors.dark.fg.default,
    minHeight: 44,
  },
  inputError: {
    borderColor: colors.dark.danger.emphasis,
    backgroundColor: colors.dark.danger.subtle,
  },
  errorText: {
    fontSize: fontSize.xs,
    color: colors.dark.danger.fg,
    marginTop: spacing.xs,
  },
});

export default Input;