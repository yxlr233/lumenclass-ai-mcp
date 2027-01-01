import { useCallback, useEffect, useRef, useState } from 'react'
import type { RoomSnapshot, WsClientMessage, WsServerMessage } from '../../../shared/types'

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error'

export interface StreamingNarration {
  id: string
  author: string
  source: string
  text: string
}

export interface ReactionItem {
  id: string
  emoji: string
  name: string
}

export interface ClassroomNotice {
  id: number
  message: string
  code?: string
}

export interface UseClassroomOptions {
  enabled: boolean
  role: 'host' | 'student'
  roomId: string
  hostKey?: string
  participantId?: string
  name?: string
}

const FATAL_CODES = new Set(['INVALID_HOST_KEY', 'INVALID_ROOM', 'INVALID_PARTICIPANT', 'INVALID_ROLE', 'JOIN_FAILED'])

export function useClassroom(options: UseClassroomOptions) {
  const { enabled, role, roomId, hostKey, participantId, name } = options
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null)
  const [status, setStatus] = useState<ConnectionStatus>('idle')
  const [fatalError, setFatalError] = useState<string | null>(null)
  const [notice, setNotice] = useState<ClassroomNotice | null>(null)
  const [streamingNarration, setStreamingNarration] = useState<StreamingNarration | null>(null)
  const [reactions, setReactions] = useState<ReactionItem[]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const noticeTimerRef = useRef<number | null>(null)
  const reactionTimersRef = useRef<number[]>([])

  const showNotice = useCallback((message: string, code?: string) => {
    setNotice({ id: Date.now() + Math.random(), message, code })
    if (noticeTimerRef.current)
      window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3600)
  }, [])

  useEffect(() => {
    if (!enabled) {
      setStatus('idle')
      return
    }
    if (role === 'student' && (!participantId || !name))
      return

    let disposed = false
    let fatal = false
    let retry = 0
    let reconnectTimer: number | undefined

    const connect = () => {
      if (disposed || fatal)
        return
      setStatus(retry === 0 ? 'connecting' : 'reconnecting')
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      let ws: WebSocket
      try {
        ws = new WebSocket(`${protocol}//${window.location.host}/ws`)
      }
      catch {
        retry += 1
        reconnectTimer = window.setTimeout(connect, Math.min(1000 * retry, 5000))
        return
      }
      wsRef.current = ws

      ws.onopen = () => {
        if (disposed) {
          ws.close()
          return
        }
        let join: WsClientMessage
        if (role === 'host')
          join = { type: 'join', roomId, role: 'host', hostKey: hostKey ?? '' }
        else
          join = { type: 'join', roomId, role: 'student', participantId: participantId ?? '', name: name ?? '' }
        ws.send(JSON.stringify(join))
      }

      ws.onmessage = (event) => {
        let message: WsServerMessage
        try {
          message = JSON.parse(String(event.data)) as WsServerMessage
        }
        catch {
          return
        }
        if (message.type === 'room:snapshot') {
          if (disposed)
            return
          retry = 0
          setSnapshot(message.snapshot)
          setStatus('connected')
          setFatalError(null)
          setStreamingNarration(prev => prev && message.snapshot.narrations.some(n => n.id === prev.id) ? null : prev)
          return
        }
        if (message.type === 'error') {
          if (disposed)
            return
          if (message.code && FATAL_CODES.has(message.code)) {
            fatal = true
            setFatalError(message.message)
            setStatus('error')
          }
          else {
            showNotice(message.message, message.code)
          }
          return
        }
        if (message.type === 'narration:start') {
          setStreamingNarration({ id: message.id, author: message.author, source: message.source, text: '' })
          return
        }
        if (message.type === 'narration:delta') {
          setStreamingNarration(prev => prev && prev.id === message.id ? { ...prev, text: prev.text + message.delta } : prev)
          return
        }
        if (message.type === 'narration:end') {
          setStreamingNarration(prev => prev && prev.id === message.id ? null : prev)
          return
        }
        if (message.type === 'reaction') {
          const item: ReactionItem = { id: message.id, emoji: message.emoji, name: message.name }
          setReactions(prev => [...prev.slice(-14), item])
          const timer = window.setTimeout(() => {
            setReactions(prev => prev.filter(r => r.id !== item.id))
          }, 3400)
          reactionTimersRef.current.push(timer)
        }
      }

      ws.onclose = () => {
        if (wsRef.current === ws)
          wsRef.current = null
        if (disposed || fatal)
          return
        retry += 1
        setStatus('reconnecting')
        reconnectTimer = window.setTimeout(connect, Math.min(900 * retry, 5000))
      }
      ws.onerror = () => {
        // onclose drives reconnects; avoid noisy errors in the console.
      }
    }

    connect()

    return () => {
      disposed = true
      if (reconnectTimer)
        window.clearTimeout(reconnectTimer)
      if (noticeTimerRef.current)
        window.clearTimeout(noticeTimerRef.current)
      for (const timer of reactionTimersRef.current)
        window.clearTimeout(timer)
      reactionTimersRef.current = []
      const ws = wsRef.current
      wsRef.current = null
      if (ws) {
        ws.onclose = null
        ws.onmessage = null
        ws.onopen = null
        ws.close()
      }
    }
  }, [enabled, role, roomId, hostKey, participantId, name, showNotice])

  const send = useCallback((message: WsClientMessage): boolean => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN)
      return false
    ws.send(JSON.stringify(message))
    return true
  }, [])

  return {
    snapshot,
    status,
    fatalError,
    notice,
    streamingNarration,
    reactions,
    send,
    showNotice,
  }
}
