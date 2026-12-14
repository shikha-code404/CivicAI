import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { AlertCircle, Crosshair, Info, MapPin } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface LocationPickerMapProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}

const pinIcon = L.divIcon({
  className: "civicai-pin-icon",
  html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:#0F294A;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(15,41,74,0.35);transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#34D399;"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

function MapViewportSync({ latitude, longitude }: { latitude: number; longitude: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([latitude, longitude], map.getZoom(), { animate: true });
  }, [latitude, longitude, map]);
  return null;
}

function ClickHandler({ onSelect }: { onSelect: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onSelect(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    },
  });
  return null;
}

export function LocationPickerMap({ latitude, longitude, onChange }: LocationPickerMapProps) {
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const eventHandlers = useMemo(
    () => ({
      dragend(e: L.DragEndEvent) {
        const marker = e.target as L.Marker;
        const pos = marker.getLatLng();
        onChange(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
        setGpsStatus("Pin adjusted manually on map.");
      },
    }),
    [onChange]
  );

  const handleRequestGps = () => {
    setGpsError(null);
    setGpsStatus(null);
    if (!navigator.geolocation) {
      setGpsError(
        "Geolocation is not supported by your browser. You can click/drag the map pin or enter the street address manually."
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        onChange(lat, lng);
        setGpsStatus(`GPS location captured (${lat}, ${lng}). Drag the pin to fine-tune if needed.`);
        setLocating(false);
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. No worries — click anywhere on the map, drag the pin, or enter the address manually."
            : "Unable to acquire GPS signal. Please click/drag the map pin or enter the address manually.";
        setGpsError(msg);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-3">
      {/* Privacy & Purpose Explanation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-blue-200 bg-civic-blue-soft/70 px-3.5 py-2.5 text-xs text-civic-navy">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-civic-blue" />
          <span>
            <strong>Why location is needed:</strong> Accurate coordinates route your grievance to the
            correct municipal ward and detect nearby duplicate reports. Public maps only show an
            approximated area to protect your privacy.
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRequestGps}
          disabled={locating}
          className="shrink-0 bg-white"
        >
          <Crosshair className="h-3.5 w-3.5" />
          {locating ? "Locating..." : "Use My GPS"}
        </Button>
      </div>

      {gpsError && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{gpsError}</span>
        </div>
      )}

      {gpsStatus && !gpsError && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span>{gpsStatus}</span>
        </div>
      )}

      {/* Interactive Map Picker */}
      <div className="overflow-hidden rounded-xl border border-civic-border">
        <div className="h-60 sm:h-72 w-full">
          <MapContainer center={[latitude, longitude]} zoom={15} className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapViewportSync latitude={latitude} longitude={longitude} />
            <ClickHandler
              onSelect={(lat, lng) => {
                onChange(lat, lng);
                setGpsStatus("Pin placed on map.");
              }}
            />
            <Marker
              position={[latitude, longitude]}
              icon={pinIcon}
              draggable
              eventHandlers={eventHandlers}
            />
          </MapContainer>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 bg-civic-surface px-3.5 py-2 text-[11px] text-slate-600 border-t border-civic-border">
          <span>Click anywhere on the map or drag the pin to adjust the exact spot.</span>
          <span className="font-mono font-semibold text-civic-navy">
            {latitude.toFixed(5)}, {longitude.toFixed(5)}
          </span>
        </div>
      </div>
    </div>
  );
}
