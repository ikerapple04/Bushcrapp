import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { ColorValue } from "react-native";

type Name = Exclude<SymbolViewProps["name"], string>;
type Md = NonNullable<Name["android"]>;
type Sf = NonNullable<Name["ios"]>;
const names = {
  map: ["map", "map"],
  routes: ["point.topleft.down.to.point.bottomright.curvepath", "route"],
  search: ["magnifyingglass", "search"],
  settings: ["gearshape", "settings"],
  download: ["arrow.down.circle", "download"],
  done: ["checkmark.circle.fill", "check_circle"],
  warning: ["exclamationmark.triangle.fill", "warning"],
  locate: ["location.fill", "my_location"],
  file: ["doc", "folder_open"],
  open: ["arrow.up.right", "open_in_new"],
  chevron: ["chevron.right", "chevron_right"],
  walk: ["figure.hiking", "hiking"],
  phone: ["phone", "call"],
  trash: ["trash", "delete"],
  refresh: ["arrow.clockwise", "refresh"],
  share: ["square.and.arrow.up", "share"],
  reverse: ["arrow.uturn.backward", "u_turn_left"],
  close: ["xmark", "close"],
  fit: ["arrow.up.left.and.arrow.down.right", "zoom_out_map"],
} satisfies Record<string, [Sf, Md]>;
export type IconName = keyof typeof names;

export function Icon({ name, color, size = 22 }: { name: IconName; color: ColorValue; size?: number }) {
  const [ios, md] = names[name];
  return <SymbolView name={{ ios, android: md, web: md }} tintColor={color} size={size} />;
}
