import { Link } from 'expo-router';
import { createElement } from 'react';
import { Platform, View } from 'react-native';
import type { Venue } from '@/domain/types';
import { Icon, Muted, T } from './kit';
import { LEAN, color } from './theme';

/** Opens the player's own maps app. Without a confirmed pin it searches by name and area. */
export function mapsUrl(v: Venue) {
  const q = v.pin ? `${v.pin.lat},${v.pin.lng}` : [v.name, v.address || v.area, 'Dhaka'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/${v.pin ? 'dir/?api=1&destination=' : 'search/?api=1&query='}${encodeURIComponent(q)}`;
}

/** OpenStreetMap's own embed: free, with no account or key. */
function liveMap({ lat, lng }: { lat: number; lng: number }) {
  const box = [lng - 0.004, lat - 0.0022, lng + 0.004, lat + 0.0022].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${lat}%2C${lng}`;
}

export function VenueMap({ venue }: { venue: Venue }) {
  // The shared preview blocks other sites, and Android will need a native map view.
  const live = venue.pin && Platform.OS === 'web' && !process.env.EXPO_PUBLIC_PREVIEW;
  return (
    <View style={{ marginTop: 16, backgroundColor: color.surface, overflow: 'hidden' }}>
      {live && createElement('iframe', {
        src: liveMap(venue.pin!), title: `Map showing ${venue.name}`, loading: 'lazy', style: { border: 0, width: '100%', height: 200, display: 'block' },
      })}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
        <Icon name={venue.pin ? 'map-marker' : 'map-marker-question-outline'} size={28} tint={color.redText} />
        <View style={{ flex: 1 }}>
          <T weight="medium">{venue.address || venue.area || 'Location to be confirmed'}</T>
          {!venue.pin && <Muted>{venue.area ? 'Exact spot not confirmed yet' : 'We’re checking where this turf is'}</Muted>}
        </View>
        {!!(venue.pin || venue.area) && (
          <Link href={mapsUrl(venue) as `https://${string}`} target="_blank" accessibilityLabel={`${venue.pin ? 'Directions to' : 'Find'} ${venue.name} in Google Maps`}>
            <View style={{ minHeight: 44, paddingHorizontal: 18, justifyContent: 'center' }}>
              <View style={{ position: 'absolute', top: 0, bottom: 0, left: 6, right: 6, borderWidth: 1.5, borderColor: color.ivory, transform: [{ skewX: LEAN }] }} />
              <T size={15} weight="bold" color={color.ivory}>{venue.pin ? 'Directions' : 'Find on map'}</T>
            </View>
          </Link>
        )}
      </View>
    </View>
  );
}
