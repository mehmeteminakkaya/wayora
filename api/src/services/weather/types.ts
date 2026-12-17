export type WeatherCondition = 'clear' | 'cloudy' | 'rain' | 'snow' | 'storm' | 'unknown'

export type AlertSeverity = 'info' | 'warning' | 'critical'

export type AlertType =
  | 'cool'
  | 'cold'
  | 'freezing'
  | 'hot'
  | 'extreme_heat'
  | 'rain'
  | 'snow'
  | 'storm'
  | 'precipitation_probability'

export type PrimaryAlert = {
  severity: AlertSeverity
  type: AlertType
  displayText: string
  start?: string
  end?: string
}

export type WeatherHour = {
  start: string
  end: string
  condition: WeatherCondition
  temperature: number | null
  precipitationProbability: number | null
  rainWarning: boolean
  primaryAlert: PrimaryAlert | null
  displayText: string
}

export type WeatherDay = {
  date: string
  status: 'available' | 'unknown'
  hours: WeatherHour[]
}

export type WeatherLocation = {
  placeIds: string[]
  days: WeatherDay[]
}

export type WeatherResponse = {
  source: 'open-meteo'
  attribution: string
  city: { slug: string; name: string; timezone: string }
  locations: WeatherLocation[]
}

export type ProviderHourly = {
  time: string[]
  weather_code: (number | null)[]
  temperature_2m: (number | null)[]
  precipitation_probability: (number | null)[]
  precipitation: (number | null)[]
}

export type ProviderResponse = {
  hourly: ProviderHourly
}
