import { useCallback, useEffect, useState } from 'react';

export interface WeatherState {
  temperature: number | null;
  apparentTemperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  conditionLabel: string;
  weatherCode: number | null;
  isDay: boolean;
  city: string;
  region: string;
  source: 'gps' | 'ip' | 'manual' | 'fallback';
  loading: boolean;
}

export interface PresetCity {
  name: string;
  region: string;
  lat: number;
  lon: number;
}

export const MINAS_PRESET_CITIES: PresetCity[] = [
  { name: 'Ouro Preto', region: 'MG', lat: -20.3856, lon: -43.5036 },
  { name: 'Mariana', region: 'MG', lat: -20.3778, lon: -43.4161 },
  { name: 'Itabirito', region: 'MG', lat: -20.2528, lon: -43.8014 },
  { name: 'Belo Horizonte', region: 'MG', lat: -19.9167, lon: -43.9345 },
  { name: 'Conselheiro Lafaiete', region: 'MG', lat: -20.6594, lon: -43.7867 },
  { name: 'Ouro Branco', region: 'MG', lat: -20.5208, lon: -43.6922 },
];

const DEFAULT_CITY = MINAS_PRESET_CITIES[0];

function mapWmoCodeToPortuguese(code: number): string {
  if (code === 0) return 'Céu limpo';
  if (code === 1) return 'Predomínio de sol';
  if (code === 2) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code === 45 || code === 48) return 'Neblina';
  if (code >= 51 && code <= 57) return 'Garoa';
  if (code >= 61 && code <= 65) return 'Chuva';
  if (code >= 66 && code <= 67) return 'Chuva fria';
  if (code >= 71 && code <= 77) return 'Neve';
  if (code >= 80 && code <= 82) return 'Pancadas de chuva';
  if (code >= 95) return 'Tempestade';
  return 'Tempo estável';
}

async function fetchOpenMeteo(lat: number, lon: number) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
    lat.toFixed(4)
  )}&longitude=${encodeURIComponent(
    lon.toFixed(4)
  )}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Falha ao obter clima');
  const data = await res.json();
  const current = data?.current;
  if (!current || typeof current.temperature_2m !== 'number') {
    throw new Error('Dados meteorológicos indisponíveis');
  }
  return {
    temperature: Math.round(current.temperature_2m),
    apparentTemperature: Math.round(current.apparent_temperature ?? current.temperature_2m),
    humidity: Math.round(current.relative_humidity_2m ?? 0),
    windSpeed: Math.round(current.wind_speed_10m ?? 0),
    weatherCode: typeof current.weather_code === 'number' ? current.weather_code : 0,
    conditionLabel: mapWmoCodeToPortuguese(current.weather_code ?? 0),
    isDay: current.is_day === 1,
  };
}

async function reverseGeocode(lat: number, lon: number): Promise<{ city: string; region: string } | null> {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      lat.toFixed(4)
    )}&longitude=${encodeURIComponent(lon.toFixed(4))}&localityLanguage=pt`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const city =
      data?.city ||
      data?.locality ||
      data?.principalSubdivision ||
      'Sua região';
    const rawRegion = String(data?.principalSubdivisionCode || data?.countryCode || '');
    const region = rawRegion.includes('-') ? rawRegion.split('-')[1] : rawRegion;
    return { city, region };
  } catch {
    return null;
  }
}

async function fetchIpLocation(): Promise<{ lat: number; lon: number; city: string; region: string } | null> {
  try {
    const res = await fetch('https://ipwho.is/?lang=pt-BR');
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success || typeof data.latitude !== 'number' || typeof data.longitude !== 'number') {
      return null;
    }
    return {
      lat: data.latitude,
      lon: data.longitude,
      city: data.city || data.region || 'Brasil',
      region: data.region_code || data.country_code || '',
    };
  } catch {
    return null;
  }
}

export function useLocalWeather() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [weather, setWeather] = useState<WeatherState>({
    temperature: null,
    apparentTemperature: null,
    humidity: null,
    windSpeed: null,
    conditionLabel: 'Carregando clima...',
    weatherCode: null,
    isDay: true,
    city: 'Localizando...',
    region: '',
    source: 'fallback',
    loading: true,
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadForCoords = useCallback(
    async (
      lat: number,
      lon: number,
      knownCity?: string,
      knownRegion?: string,
      source: WeatherState['source'] = 'gps'
    ) => {
      setWeather((prev) => ({ ...prev, loading: true }));
      try {
        const [meteo, geo] = await Promise.all([
          fetchOpenMeteo(lat, lon),
          knownCity ? Promise.resolve({ city: knownCity, region: knownRegion || '' }) : reverseGeocode(lat, lon),
        ]);
        setWeather({
          ...meteo,
          city: geo?.city || DEFAULT_CITY.name,
          region: geo?.region || '',
          source,
          loading: false,
        });
      } catch {
        setWeather((prev) => ({
          ...prev,
          conditionLabel: 'Clima indisponível',
          city: knownCity || prev.city || DEFAULT_CITY.name,
          region: knownRegion || prev.region || DEFAULT_CITY.region,
          loading: false,
        }));
      }
    },
    []
  );

  const detectLocation = useCallback(async () => {
    setWeather((prev) => ({ ...prev, loading: true }));

    const tryFallbackIpOrDefault = async () => {
      const ipLoc = await fetchIpLocation();
      if (ipLoc) {
        await loadForCoords(ipLoc.lat, ipLoc.lon, ipLoc.city, ipLoc.region, 'ip');
      } else {
        await loadForCoords(DEFAULT_CITY.lat, DEFAULT_CITY.lon, DEFAULT_CITY.name, DEFAULT_CITY.region, 'fallback');
      }
    };

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void loadForCoords(pos.coords.latitude, pos.coords.longitude, undefined, undefined, 'gps');
        },
        () => {
          void tryFallbackIpOrDefault();
        },
        { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
      );
    } else {
      await tryFallbackIpOrDefault();
    }
  }, [loadForCoords]);

  const selectCity = useCallback(
    (preset: PresetCity) => {
      void loadForCoords(preset.lat, preset.lon, preset.name, preset.region, 'manual');
    },
    [loadForCoords]
  );

  useEffect(() => {
    void detectLocation();
    const refresh = window.setInterval(() => {
      void detectLocation();
    }, 15 * 60 * 1000);
    return () => window.clearInterval(refresh);
  }, [detectLocation]);

  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const formattedTime = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  return {
    now,
    formattedDate: formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1),
    formattedTime,
    weather,
    detectLocation,
    selectCity,
  };
}
