export type SkyWeatherScenario = 'morning' | 'sunset' | 'storm' | 'night';

export interface SkyWeatherPreset {
  id: SkyWeatherScenario;
  timeOfDay: number;
  weather: 'clear' | 'storm';
}

export const SKY_WEATHER_PRESETS: Record<SkyWeatherScenario, SkyWeatherPreset> = {
  morning: { id: 'morning', timeOfDay: 7.2, weather: 'clear' },
  sunset: { id: 'sunset', timeOfDay: 18.3, weather: 'clear' },
  storm: { id: 'storm', timeOfDay: 14.0, weather: 'storm' },
  night: { id: 'night', timeOfDay: 23.0, weather: 'clear' },
};
