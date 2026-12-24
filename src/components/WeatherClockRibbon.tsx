import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  MapPin,
  RefreshCw,
  Sun,
} from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import {
  formatCurrentDateTimePt,
  MINAS_PRESET_CITIES,
  type PresetCity,
  type WeatherState,
} from '../hooks/useLocalWeather';

interface WeatherClockRibbonProps {
  weather: WeatherState;
  editionLabel: string;
  onRefreshLocation: () => void;
  onSelectCity: (city: PresetCity) => void;
}

function LiveClockSegment() {
  const [clock, setClock] = useState(() => formatCurrentDateTimePt());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(formatCurrentDateTimePt());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      <span className="font-medium text-ink whitespace-nowrap">{clock.formattedDate}</span>
      <span className="text-rule-strong" aria-hidden="true">·</span>
      <span className="font-mono tabular-nums text-ink whitespace-nowrap">{clock.formattedTime}</span>
    </>
  );
}

function WeatherGlyph({ code }: { code: number | null }) {
  if (code === null) return <CloudSun className="w-3.5 h-3.5 text-ink-muted shrink-0" />;
  if (code === 0 || code === 1) return <Sun className="w-3.5 h-3.5 text-crimson shrink-0" />;
  if (code === 2) return <CloudSun className="w-3.5 h-3.5 text-ink-secondary shrink-0" />;
  if (code === 3) return <Cloud className="w-3.5 h-3.5 text-ink-secondary shrink-0" />;
  if (code === 45 || code === 48) return <CloudFog className="w-3.5 h-3.5 text-ink-muted shrink-0" />;
  if (code >= 51 && code <= 57) return <CloudDrizzle className="w-3.5 h-3.5 text-lapis shrink-0" />;
  if (code >= 61 && code <= 82) return <CloudRain className="w-3.5 h-3.5 text-lapis shrink-0" />;
  if (code >= 95) return <CloudLightning className="w-3.5 h-3.5 text-crimson shrink-0" />;
  return <CloudSun className="w-3.5 h-3.5 text-ink-secondary shrink-0" />;
}

export const WeatherClockRibbon = memo(function WeatherClockRibbon({
  weather,
  editionLabel,
  onRefreshLocation,
  onSelectCity,
}: WeatherClockRibbonProps) {
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const locationText = weather.region ? `${weather.city}, ${weather.region}` : weather.city;

  return (
    <div className="border-b border-rule bg-paper-muted/80 text-xs text-ink-secondary">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <LiveClockSegment />
          <span className="text-rule-strong hidden sm:inline" aria-hidden="true">·</span>

          <div className="relative flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCityPickerOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
              title="Alterar cidade ou atualizar localização"
            >
              <WeatherGlyph code={weather.weatherCode} />
              {weather.temperature !== null ? (
                <span className="font-semibold tabular-nums text-ink">
                  {weather.temperature}°C
                </span>
              ) : (
                <span className="text-ink-muted">--°C</span>
              )}
              <span className="text-ink-secondary">{locationText}</span>
              <span className="text-ink-muted hidden md:inline">({weather.conditionLabel})</span>
            </button>

            <button
              type="button"
              onClick={onRefreshLocation}
              className="p-1 text-ink-muted hover:text-crimson transition-colors cursor-pointer"
              title="Detectar minha localização atual"
              aria-label="Detectar minha localização atual"
            >
              <RefreshCw className={`w-3 h-3 ${weather.loading ? 'animate-spin' : ''}`} />
            </button>

            {cityPickerOpen && (
              <div className="absolute left-0 top-full mt-2 w-60 bg-paper-surface border border-rule-strong shadow-xl z-40 p-2">
                <button
                  type="button"
                  onClick={() => {
                    onRefreshLocation();
                    setCityPickerOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-medium text-crimson hover:bg-paper-muted transition-colors cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  Usar minha localização exata
                </button>
                <div className="my-1.5 border-t border-rule" />
                <p className="px-3 py-1 text-[11px] text-ink-muted">Principais cidades</p>
                {MINAS_PRESET_CITIES.map((city) => (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() => {
                      onSelectCity(city);
                      setCityPickerOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-left text-xs text-ink hover:bg-paper-muted transition-colors cursor-pointer"
                  >
                    <span>{city.name}</span>
                    <span className="text-ink-muted">{city.region}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-3 text-ink-muted whitespace-nowrap">
          <span>{editionLabel || 'Noticiáveis · Edição Digital'}</span>
        </div>
      </div>
    </div>
  );
});
