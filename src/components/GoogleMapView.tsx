import React, { useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { useTranslation } from 'react-i18next';
import { useLanguageSwitch } from './LanguageRouter';

export interface MapPinItem {
  id: string;
  title: string;
  subtitle?: string;
  lat: number;
  lng: number;
}

interface GoogleMapViewProps {
  pins: MapPinItem[];
  defaultCenter?: { lat: number; lng: number };
  defaultZoom?: number;
  heightClass?: string;
  focusedPinId?: string | null;
}

const MarkerItem: React.FC<{
  pin: MapPinItem;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
}> = ({ pin, isSelected, onSelect, onClose }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: pin.lat, lng: pin.lng }}
        onClick={onSelect}
        title={pin.title}
      >
        <Pin
          background={isSelected ? '#DCAC3F' : '#9A3034'}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={240}>
          <div className="text-[#1A1A15] p-1 space-y-1">
            <div className="text-xs font-bold">{pin.title}</div>
            {pin.subtitle && (
              <div className="text-[11px] text-neutral-600">{pin.subtitle}</div>
            )}
            <div className="text-[10px] font-mono text-neutral-600" dir="ltr">
              {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const GoogleMapView: React.FC<GoogleMapViewProps> = ({
  pins,
  defaultCenter = { lat: 30.0444, lng: 31.2357 },
  defaultZoom = 6,
  heightClass = 'h-[440px]',
  focusedPinId = null,
}) => {
  const { t } = useTranslation();
  const { currentLang } = useLanguageSwitch();
  const [selectedId, setSelectedId] = useState<string | null>(focusedPinId);

  React.useEffect(() => {
    if (focusedPinId) {
      setSelectedId(focusedPinId);
    }
  }, [focusedPinId]);

  const focusedPin = focusedPinId
    ? pins.find((p) => p.id === focusedPinId)
    : undefined;
  const resolvedCenter = focusedPin
    ? { lat: focusedPin.lat, lng: focusedPin.lng }
    : defaultCenter;
  const resolvedZoom = focusedPin ? Math.max(defaultZoom, 10) : defaultZoom;

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  if (!apiKey) {
    return (
      <div
        className={`w-full ${heightClass} bg-[var(--surface-cad)] border border-[var(--line)] p-6 flex flex-col justify-between`}
      >
        <div className="text-xs text-neutral-400">{t('map.apiKeyNotice')}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto py-4">
          {pins.map((p) => {
            const isFocused = focusedPinId === p.id;
            return (
              <div
                key={p.id}
                className={`border p-3 text-xs space-y-1 transition-colors ${
                  isFocused
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)]/10'
                    : 'border-[var(--line)]/50'
                }`}
              >
                <div className="font-semibold text-[var(--white)]">{p.title}</div>
                {p.subtitle && (
                  <div className="text-neutral-400">{p.subtitle}</div>
                )}
                <div className="font-mono text-[var(--accent-gold)]" dir="ltr">
                  {p.lat.toFixed(4)}, {p.lng.toFixed(4)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full ${heightClass} border border-[var(--line)]/60 overflow-hidden`}
    >
      <APIProvider
        apiKey={apiKey}
        libraries={['marker']}
        language={currentLang === 'zh' ? 'zh-CN' : currentLang}
        region="EG"
      >
        <GoogleMap
          key={focusedPinId || 'default'}
          mapId="DEMO_MAP_ID"
          defaultCenter={resolvedCenter}
          defaultZoom={resolvedZoom}
          gestureHandling="greedy"
          disableDefaultUI={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          onClick={() => setSelectedId(null)}
          style={{ width: '100%', height: '100%' }}
        >
          {pins.map((pin) => (
            <MarkerItem
              key={pin.id}
              pin={pin}
              isSelected={selectedId === pin.id}
              onSelect={() => setSelectedId(pin.id)}
              onClose={() => setSelectedId(null)}
            />
          ))}
        </GoogleMap>
      </APIProvider>
    </div>
  );
};
