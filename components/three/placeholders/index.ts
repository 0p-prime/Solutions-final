import { Group, type Object3D } from "three";
import type { AssetKey } from "@/lib/intro/assets";
import { buildAirshipPlaceholder } from "./airship";
import { buildCardPlaceholder } from "./card";
import { buildCityPlaceholder } from "./city";
import { buildKatanaPlaceholder } from "./katana";
import { buildSamuraiPlaceholder } from "./samurai";

export const PLACEHOLDERS: Record<AssetKey, () => Object3D> = {
  katana: buildKatanaPlaceholder,
  card: buildCardPlaceholder,
  airship: buildAirshipPlaceholder,
  samurai: buildSamuraiPlaceholder,
  city: buildCityPlaceholder,
  cityFar: () => new Group(),
};
