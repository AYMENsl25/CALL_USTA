import * as Location from 'expo-location';
import { Coord } from '../data/fixtures';

/** Requests foreground permission (if not already granted) and returns
 * the device's current position, or null if denied/unavailable — callers
 * degrade gracefully (no real location shown) rather than throwing, since
 * this runs from polling loops that shouldn't crash a screen over a
 * permission the user hasn't granted yet. */
export async function getCurrentCoord(): Promise<Coord | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch {
    return null;
  }
}
