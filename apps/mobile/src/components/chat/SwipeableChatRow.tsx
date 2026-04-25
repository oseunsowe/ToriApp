import { View } from 'react-native';

export interface SwipeAction {
  label: string;
  icon: string;
  color: string;
  onPress: () => void;
}

interface Props {
  children: React.ReactNode;
  actions?: SwipeAction[];
  onSwipeOpen?: () => void;
}

export function SwipeableChatRow({ children, actions, onSwipeOpen }: Props) {
  void actions;
  void onSwipeOpen;
  return <View>{children}</View>;
}
