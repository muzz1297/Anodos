import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';
import { colors } from '../theme';

export const AnodosLogo = ({ size = 64 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <Path d="M50 25 L25 80" stroke={colors.indigo} strokeWidth="12" strokeLinecap="round" />
    <Path d="M50 25 L75 80" stroke={colors.ember} strokeWidth="12" strokeLinecap="round" />
    <Circle cx="50" cy="25" r="8" fill={colors.textPrimary} />
  </Svg>
);
