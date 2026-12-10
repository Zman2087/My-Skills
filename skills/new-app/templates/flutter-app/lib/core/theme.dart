import 'package:flutter/material.dart';

/// Design tokens: spacing in logical pixels. Colours come from the Material 3
/// scheme below, so light/dark and a rebrand stay one edit (change the seed).
/// Material 3 keeps 48 dp minimum touch targets by default.
abstract final class Spacing {
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 16;
  static const double lg = 24;
}

const _seed = Color(0xFF1F4D78);

ThemeData buildTheme(Brightness brightness) => ThemeData(
  colorScheme: ColorScheme.fromSeed(seedColor: _seed, brightness: brightness),
  materialTapTargetSize: MaterialTapTargetSize.padded,
  inputDecorationTheme: const InputDecorationTheme(
    border: OutlineInputBorder(),
  ),
);
