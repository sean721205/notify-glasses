import type { AgendaEvent, AgendaTask, WidgetPayload } from './sample'

export type TodayResponse = {
  connected: boolean
  configured: boolean
  source: 'google' | 'sample'
  message: string
  payload: WidgetPayload
  events: AgendaEvent[]
  tasks: AgendaTask[]
}
