import type {RescueArtId} from '../../lib/streakRescueView';

/** BL-126: placeholder Lottie until Rey's files land. Replace the JSON files at these paths; nothing here changes. */
export const STREAK_ART:Record<RescueArtId,object>={
 flameLoop:require('../../../assets/animals/streak/streak_flame_loop.json'),
 flameIgnite:require('../../../assets/animals/streak/streak_flame_ignite.json'),
 iceFreeze:require('../../../assets/animals/streak/streak_ice_freeze.json'),
 iceIdle:require('../../../assets/animals/streak/streak_ice_idle.json'),
 iceShatter:require('../../../assets/animals/streak/streak_ice_shatter.json'),
};
